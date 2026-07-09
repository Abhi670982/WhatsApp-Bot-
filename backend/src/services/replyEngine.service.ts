import { AIService } from './ai/ai.service';
import { UserRepository, ConfigurationRepository, ReplyRepository } from '../repositories';
import { logger } from './logger.service';
import { analyticsService } from './analytics.service';

export class ReplyEngine {
  private aiService: AIService;
  private userRepo: UserRepository;
  private configRepo: ConfigurationRepository;
  private replyRepo: ReplyRepository;

  constructor(aiService: AIService) {
    this.aiService = aiService;
    this.userRepo = new UserRepository();
    this.configRepo = new ConfigurationRepository();
    this.replyRepo = new ReplyRepository();
  }

  async evaluateAndDraftReply(
    whatsappId: string,
    contextPrompt: string,
    messageId: string,
    chatId: string
  ): Promise<{
    shouldReply: boolean;
    action: 'reply' | 'wait' | 'react' | 'ignore';
    reaction?: string;
    draftReply?: string;
    reasoning: string;
    delaySeconds: number;
    replyRecordId: string;
  }> {
    const startTime = Date.now();
    logger.info(`Evaluating smart reply logic for contact: ${whatsappId}`);

    // Fetch user profile settings
    let user = await this.userRepo.getByUsername('Abhi');
    if (!user) {
      // Create default user profile if not present
      user = await this.userRepo.create({
        username: 'Abhi',
        personalityProfile: {
          emojiFrequency: 0.3,
          averageReplyLength: 12,
          formalityScore: 0.2,
          abbreviationBias: 0.5,
          commonPhrases: ['got it', 'hey', 'lol', 'hbu', 'cool'],
          commonKeywords: ['cool', 'nice', 'sure'],
          punctuationHabits: {
            useExclamation: 0.2,
            useEllipsis: 0.1,
            useDoubleQuestion: 0.1
          },
          humourFrequency: 0.3,
          greetingPatterns: ['hi', 'hey', 'yo'],
          signoffPatterns: ['bye', 'ttyl'],
          replyTimingAvgSeconds: 10,
          languageMixing: 0.2
        }
      });
    }

    // Fetch config
    let config = await this.configRepo.getSystemConfig();
    if (!config) {
      config = await this.configRepo.create({ key: 'system_config' });
    }

    const systemPrompt = `
You are the AI duplicate of Abhi. You talk exactly like Abhi.

Here are your conversational guidelines to mimic:
- Emoji Frequency: ${user.personalityProfile.emojiFrequency} (0 = none, 1 = every sentence)
- Word Count Preference: ~${user.personalityProfile.averageReplyLength} words.
- Formality Score: ${user.personalityProfile.formalityScore} (0 = very casual/slang/slurred words/no caps, 1 = proper punctuation and capitalization)
- Abbreviation Bias: ${user.personalityProfile.abbreviationBias} (0 = spell out everything, 1 = heavy use of abbreviations like hbu, ttyl, lol, np, ok, gn, gm)
- Common Phrases: ${user.personalityProfile.commonPhrases.join(', ')}
- Punctuation Exclamation: ${user.personalityProfile.punctuationHabits.useExclamation}
- Double Questions: ${user.personalityProfile.punctuationHabits.useDoubleQuestion}
- Humour Frequency: ${user.personalityProfile.humourFrequency !== undefined ? user.personalityProfile.humourFrequency : 0.3} (0 = dry/serious, 1 = always joking/heavy emoji humour/laughter abbreviations)
- Romanized Hindi (Hinglish) Mixing rate: ${user.personalityProfile.languageMixing !== undefined ? user.personalityProfile.languageMixing : 0.2} (0 = English only, 1 = heavy code-switching using words like kya, yaar, kar, hai, etc.)
- Preferred Greetings: ${user.personalityProfile.greetingPatterns && user.personalityProfile.greetingPatterns.length ? user.personalityProfile.greetingPatterns.join(', ') : 'hi, hey'}
- Preferred Sign-offs: ${user.personalityProfile.signoffPatterns && user.personalityProfile.signoffPatterns.length ? user.personalityProfile.signoffPatterns.join(', ') : 'bye'}

You must review the conversation memory and recent messages, then determine your next actions.
Do NOT blindly reply to everything.
If:
- The sender just said "ok", "cool", "bye" or a simple thumbs-up, you might select "ignore" or "react" with a suitable emoji (like 👍, 😂, 💯).
- You already sent the last message and it's a statement, select "wait" to let them answer.
- It requires an actual answer, select "reply" and draft a reply in character.

Respond ONLY with a JSON object in this exact schema:
{
  "shouldReply": boolean,
  "action": "reply" | "wait" | "react" | "ignore",
  "reaction": "emoji string (e.g. 👍, 😂, 😂) or empty string",
  "draftReply": "The text of your response, mimicking Abhi's style, abbreviations, and formatting exactly.",
  "reasoning": "Brief explanation of why you chose this action"
}
`;

    const userPrompt = `
Here is the conversation context & history:
${contextPrompt}

Review the context and output your decision JSON:
`;

    const response = await this.aiService.generateChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      config.grokConfig.temperature || 0.7,
      1000,
      true,
      config.grokConfig.model
    );

    let result = {
      shouldReply: false,
      action: 'ignore' as any,
      reaction: '',
      draftReply: '',
      reasoning: 'Failed to evaluate'
    };

    try {
      result = JSON.parse(response.content.trim());
    } catch (err: any) {
      logger.error(`Error parsing smart reply evaluation: ${err.message}. Raw: ${response.content}`);
    }

    const latencyMs = Date.now() - startTime;
    const tokensUsed = response.promptTokens + response.completionTokens;

    // Log telemetry statistics
    await analyticsService.logApiUsage(tokensUsed, latencyMs);
    if (result.shouldReply) {
      await analyticsService.logReplyGenerated();
    }

    // Calculate humanized delay in seconds
    let delaySeconds = config.minDelaySeconds;
    if (result.draftReply) {
      const length = result.draftReply.length;
      const computedDelay = Math.round((length / 12) + config.minDelaySeconds + Math.random() * (config.maxDelaySeconds - config.minDelaySeconds));
      delaySeconds = Math.max(config.minDelaySeconds, Math.min(config.maxDelaySeconds, computedDelay));
    }

    // Save reply record to Database
    const replyRecord = await this.replyRepo.create({
      messageId,
      chatId,
      aiDraftContent: result.action === 'react' ? `[Reaction] ${result.reaction}` : (result.draftReply || ''),
      actualSentContent: '',
      status: result.shouldReply ? 'draft' : 'ignored',
      decisionReasoning: result.reasoning || '',
      latencyMs,
      tokensUsed
    });

    return {
      ...result,
      delaySeconds,
      replyRecordId: replyRecord._id.toString()
    };
  }
}
