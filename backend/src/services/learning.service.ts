import { AIService } from './ai/ai.service';
import { UserRepository, LearningRepository, ConfigurationRepository, MessageRepository } from '../repositories';
import { logger } from './logger.service';
import { analyticsService } from './analytics.service';

export class LearningService {
  private aiService: AIService;
  private userRepo: UserRepository;
  private learningRepo: LearningRepository;

  constructor(aiService: AIService) {
    this.aiService = aiService;
    this.userRepo = new UserRepository();
    this.learningRepo = new LearningRepository();
  }

  async analyzeAndLearn(
    chatId: string,
    aiDraftContent: string,
    userActualContent: string
  ): Promise<any> {
    if (!aiDraftContent || !userActualContent) return;

    logger.info(`Analyzing user response to refine personality profiling...`);

    // Extract reply timing (latency of user actual response compared to last incoming message)
    let replyTimingSec = 10;
    try {
      const messageRepo = new MessageRepository();
      const recentIncoming = await messageRepo.find({ chatId, isFromMe: false }, 1, { timestamp: -1 });
      if (recentIncoming.length > 0) {
        const lastIncoming = recentIncoming[0];
        const diffMs = Date.now() - new Date(lastIncoming.timestamp).getTime();
        replyTimingSec = Math.max(1, Math.round(diffMs / 1000));
      }
    } catch (err: any) {
      logger.error('Error calculating user reply timing for learning:', err.message);
    }

    // Heuristics for greetings, signoffs, language mix, humour
    const hasHumour = /lol|haha|lmao|xd|😂|🤣|😅/i.test(userActualContent) ? 1 : 0;
    
    const greetingRegex = /^(hi|hey|hello|yo|sup|hola|morning|evening|gm|gn)\b/i;
    const matchGreeting = userActualContent.match(greetingRegex);
    const detectedGreeting = matchGreeting ? matchGreeting[1].toLowerCase() : '';

    const signoffRegex = /\b(bye|ttyl|brb|gn|goodnight|talk later|see ya|tc)\b\.?$/i;
    const matchSignoff = userActualContent.match(signoffRegex);
    const detectedSignoff = matchSignoff ? matchSignoff[1].toLowerCase() : '';

    const romanHindiWords = /\b(kya|kar|hai|thik|haan|yaar|bhai|acha|kal|aaj|ab|kuch|tum|aap|ho|rha|rhi|gaya|gayi|tha|thi|hu|se|ko|hi|na)\b/i;
    const isHindiMix = romanHindiWords.test(userActualContent) ? 1 : 0;

    const comparisonPrompt = `
You are a linguistic styling analyst. Compare this AI Draft reply with Abhi's Actual Reply.
Identify how Abhi's style differs from the AI draft, and provide delta weights to move the AI closer to Abhi's vocabulary and formatting.

AI Draft: "${aiDraftContent}"
Abhi's Actual Reply: "${userActualContent}"

Respond ONLY with a JSON object in this exact schema:
{
  "semanticSimilarity": number (from 0.0 to 1.0, rating how similar the meaning is),
  "analysis": "Short text summary comparing style, greetings, endings, and formatting choices",
  "adjustments": {
    "emojiFrequencyDelta": number (between -0.2 and 0.2, representing if AI should write more or fewer emojis),
    "averageReplyLengthDelta": number (between -5 and 5, representing if AI replies should be longer or shorter in word counts),
    "formalityScoreDelta": number (between -0.2 and 0.2, representing if AI should write more formally or informally),
    "abbreviationBiasDelta": number (between -0.2 and 0.2, representing if AI should abbreviate more or less)
  },
  "newPhrasesDetected": ["array of newly detected phrases or slang words used in the Actual Reply"],
  "newKeywordsDetected": ["array of newly detected keywords used in the Actual Reply"]
}
`;

    try {
      const configRepo = new ConfigurationRepository();
      const config = await configRepo.getSystemConfig();
      const activeModel = config?.grokConfig?.model || 'gemini-2.5-flash';

      const response = await this.aiService.generateChatCompletion(
        [
          { role: 'system', content: 'You are a linguistic profile comparison agent. Output ONLY valid JSON.' },
          { role: 'user', content: comparisonPrompt }
        ],
        0.2,
        800,
        true,
        activeModel
      );

      const feedback = JSON.parse(response.content.trim());

      // Save learning entry
      await this.learningRepo.create({
        chatId,
        aiDraftContent,
        userActualContent,
        semanticSimilarity: feedback.semanticSimilarity || 0,
        differencesAnalyzed: feedback.analysis || '',
        feedbackApplied: true
      });

      // Log to analytics database
      if (feedback.semanticSimilarity !== undefined) {
        await analyticsService.logLearningSimilarity(feedback.semanticSimilarity);
      }

      // Update personality profiles
      const user = await this.userRepo.getByUsername('Abhi');
      if (user) {
        const profile = user.personalityProfile;
        
        const emojiFrequency = Math.max(0, Math.min(1, profile.emojiFrequency + (feedback.adjustments?.emojiFrequencyDelta || 0)));
        const averageReplyLength = Math.max(3, Math.min(100, Math.round(profile.averageReplyLength + (feedback.adjustments?.averageReplyLengthDelta || 0))));
        const formalityScore = Math.max(0, Math.min(1, profile.formalityScore + (feedback.adjustments?.formalityScoreDelta || 0)));
        const abbreviationBias = Math.max(0, Math.min(1, profile.abbreviationBias + (feedback.adjustments?.abbreviationBiasDelta || 0)));
        
        // Update new attributes
        const humourFrequency = Math.max(0, Math.min(1, (profile.humourFrequency !== undefined ? profile.humourFrequency : 0.3) * 0.9 + hasHumour * 0.1));
        const languageMixing = Math.max(0, Math.min(1, (profile.languageMixing !== undefined ? profile.languageMixing : 0.2) * 0.9 + isHindiMix * 0.1));
        const replyTimingAvgSeconds = Math.round((profile.replyTimingAvgSeconds !== undefined ? profile.replyTimingAvgSeconds : 10) * 0.9 + replyTimingSec * 0.1);

        const greetingPatterns = Array.from(new Set([
          ...(profile.greetingPatterns || []),
          ...(detectedGreeting ? [detectedGreeting] : [])
        ])).slice(0, 10);

        const signoffPatterns = Array.from(new Set([
          ...(profile.signoffPatterns || []),
          ...(detectedSignoff ? [detectedSignoff] : [])
        ])).slice(0, 10);

        const commonPhrases = Array.from(new Set([...profile.commonPhrases, ...(feedback.newPhrasesDetected || [])])).slice(0, 30);
        const commonKeywords = Array.from(new Set([...profile.commonKeywords, ...(feedback.newKeywordsDetected || [])])).slice(0, 30);

        await this.userRepo.update(user._id, {
          personalityProfile: {
            ...profile,
            emojiFrequency,
            averageReplyLength,
            formalityScore,
            abbreviationBias,
            commonPhrases,
            commonKeywords,
            humourFrequency,
            languageMixing,
            replyTimingAvgSeconds,
            greetingPatterns,
            signoffPatterns
          }
        });

        logger.info(`Linguistic model updated in database for user Abhi. Similarity: ${feedback.semanticSimilarity}`);
      }

      return feedback;
    } catch (err: any) {
      logger.error(`Error in LearningService analysis: ${err.message}`);
    }
  }
}
