import { ChatRepository, ContactRepository, MessageRepository, ConfigurationRepository } from '../repositories';
import { AIService } from './ai/ai.service';
import { logger } from './logger.service';

export class MemoryService {
  private chatRepo: ChatRepository;
  private contactRepo: ContactRepository;
  private messageRepo: MessageRepository;
  private aiService: AIService;

  constructor(aiService: AIService) {
    this.chatRepo = new ChatRepository();
    this.contactRepo = new ContactRepository();
    this.messageRepo = new MessageRepository();
    this.aiService = aiService;
  }

  async getOrCreateContactAndChat(whatsappId: string, name: string = '', pushname: string = ''): Promise<{ contact: any, chat: any }> {
    let contact = await this.contactRepo.getByWhatsappId(whatsappId);
    if (!contact) {
      contact = await this.contactRepo.create({
        whatsappId,
        name: name || pushname || 'Unknown Contact',
        pushname: pushname || '',
        relationshipType: 'unknown',
        topicsDiscussed: [],
        preferences: [],
        summary: ''
      });
      logger.info(`Created new contact in database for ${whatsappId}`);
    } else if (name && contact.name !== name) {
      // Keep contact name updated if changed
      await this.contactRepo.update(contact._id.toString(), { name });
      contact.name = name;
    }

    let chat = await this.chatRepo.getByWhatsappId(whatsappId);
    if (!chat) {
      chat = await this.chatRepo.create({
        whatsappId,
        contactId: contact._id,
        summary: '',
        currentTopic: '',
        peopleMentioned: [],
        pendingQuestions: [],
        mood: 'neutral',
        relationship: 'unknown',
        currentIntent: ''
      });
      logger.info(`Created new chat in database for ${whatsappId}`);
    }

    return { contact, chat };
  }

  async saveMessage(chatId: string, msgData: {
    whatsappMsgId: string;
    senderId: string;
    senderName: string;
    content: string;
    timestamp: Date;
    isFromMe: boolean;
    serializedData?: any;
  }) {
    let msg = await this.messageRepo.getByWhatsappMsgId(msgData.whatsappMsgId);
    if (!msg) {
      msg = await this.messageRepo.create({
        chatId,
        ...msgData
      });
      
      // Update last message timestamp in Chat
      await this.chatRepo.update(chatId, { lastMessageTimestamp: msgData.timestamp });
    }
    return msg;
  }

  async getChatHistory(chatId: string, limit: number = 30) {
    return this.messageRepo.getRecentMessages(chatId, limit);
  }

  async buildContextPrompt(whatsappId: string): Promise<string> {
    const { contact, chat } = await this.getOrCreateContactAndChat(whatsappId);
    
    const maxMessages = parseInt(process.env.MAX_CONTEXT_MESSAGES || '30', 10);
    const messages = await this.getChatHistory(chat._id, maxMessages);

    // Refresh context periodically: when summary is empty OR every 10 messages
    const shouldRefresh = messages.length >= 3 && (!chat.summary || messages.length % 10 === 0);
    if (shouldRefresh) {
      try {
        await this.refreshContext(chat, contact, messages);
        // Reload chat after update
        const updatedChat = await this.chatRepo.findById(chat._id);
        if (updatedChat) {
          Object.assign(chat, updatedChat);
        }
        // Reload contact after update
        const updatedContact = await this.contactRepo.findById(contact._id);
        if (updatedContact) {
          Object.assign(contact, updatedContact);
        }
      } catch (err) {
        logger.error(`Failed to refresh conversation context for ${whatsappId}:`, err);
      }
    }

    // Map and truncate message content to save tokens
    const messagesBlock = messages
      .map(m => {
        const truncatedContent = m.content.length > 500 ? m.content.substring(0, 500) + '... [truncated]' : m.content;
        return `[${m.timestamp.toISOString()}] ${m.isFromMe ? 'Me' : contact.nickname || contact.name}: ${truncatedContent}`;
      })
      .join('\n');

    return `
=== CONVERSATION LONG-TERM MEMORY ===
Contact Name: ${contact.name} (Nickname: ${contact.nickname || 'None'})
Relationship: ${contact.relationshipType} (${chat.relationship || 'unknown'})
Contact Preferences: ${contact.preferences && contact.preferences.length ? contact.preferences.join(', ') : 'None stored'}
Topics Previously Discussed: ${contact.topicsDiscussed && contact.topicsDiscussed.length ? contact.topicsDiscussed.join(', ') : 'None stored'}
General Summary: ${contact.summary || 'No general relationship summary yet.'}

=== CONVERSATION CONTEXT ENGINE ===
Summary of current conversation flow: ${chat.summary || 'Starting fresh.'}
Current Topic: ${chat.currentTopic || 'General conversation'}
People Mentioned: ${chat.peopleMentioned && chat.peopleMentioned.length ? chat.peopleMentioned.join(', ') : 'None'}
Mood: ${chat.mood || 'neutral'}
Pending Unanswered Questions:
${chat.pendingQuestions && chat.pendingQuestions.length ? chat.pendingQuestions.map((q: string) => `- ${q}`).join('\n') : '- None'}
Current Sender Intent: ${chat.currentIntent || 'Greeting/Conversation'}

=== RECENT MESSAGES (Last ${messages.length} messages) ===
${messagesBlock}
`;
  }

  async refreshContext(chat: any, contact: any, messages: any[]): Promise<void> {
    logger.info(`Refreshing context engine metadata using AI for chat: ${chat.whatsappId}`);
    
    // Truncate messages block for metadata analysis call too
    const messagesBlock = messages
      .map(m => {
        const truncatedContent = m.content.length > 300 ? m.content.substring(0, 300) + '...' : m.content;
        return `[${m.timestamp.toISOString()}] ${m.isFromMe ? 'Me' : contact.name}: ${truncatedContent}`;
      })
      .join('\n');

    const prompt = `
Analyze the following recent messages between Me and ${contact.name}.
Generate a structured JSON output summarizing the current conversation metadata. Also extract any new preferences or instructions the user expressed.

Recent messages:
${messagesBlock}

Respond ONLY with a JSON object in this exact schema:
{
  "summary": "Concise summary of the recent conversation flow (1-3 sentences)",
  "currentTopic": "Main topic currently being discussed",
  "peopleMentioned": ["array of names mentioned in conversation"],
  "pendingQuestions": ["array of unanswered questions asked by either party"],
  "mood": "Detected emotional tone (e.g. friendly, professional, urgent, casual)",
  "relationship": "Refined relationship description (e.g. close friend, family, developer partner)",
  "currentIntent": "The sender's current intent in their latest message",
  "extractedPreferences": ["newly detected preferences e.g. prefers short responses, busy on weekends"]
}
`;
    
    const systemPrompt = "You are a professional conversation analyst. You extract clean, structured metadata about text chats. You output ONLY valid JSON.";
    
    const configRepo = new ConfigurationRepository();
    const config = await configRepo.getSystemConfig();
    const activeModel = config?.grokConfig?.model || 'gemini-2.5-flash';

    const response = await this.aiService.generateChatCompletion([
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt }
    ], 0.2, 800, true, activeModel);

    try {
      const metadata = JSON.parse(response.content.trim());
      
      await this.chatRepo.update(chat._id, {
        summary: metadata.summary || '',
        currentTopic: metadata.currentTopic || '',
        peopleMentioned: metadata.peopleMentioned || [],
        pendingQuestions: metadata.pendingQuestions || [],
        mood: metadata.mood || 'neutral',
        relationship: metadata.relationship || 'unknown',
        currentIntent: metadata.currentIntent || ''
      });

      // Update Contact record with cumulative fields
      const updatedTopics = Array.from(new Set([...(contact.topicsDiscussed || []), ...(metadata.currentTopic ? [metadata.currentTopic] : [])]));
      const updatedPreferences = Array.from(new Set([...(contact.preferences || []), ...(metadata.extractedPreferences || [])])).slice(0, 20);
      
      let relationshipType = contact.relationshipType;
      if (metadata.relationship) {
        const lowerRel = metadata.relationship.toLowerCase();
        if (lowerRel.includes('friend')) relationshipType = 'friend';
        else if (lowerRel.includes('family') || lowerRel.includes('parent') || lowerRel.includes('brother') || lowerRel.includes('sister')) relationshipType = 'family';
        else if (lowerRel.includes('work') || lowerRel.includes('office') || lowerRel.includes('client') || lowerRel.includes('boss')) relationshipType = 'work';
        else if (lowerRel.includes('acquaintance')) relationshipType = 'acquaintance';
      }

      await this.contactRepo.update(contact._id, {
        relationshipType,
        topicsDiscussed: updatedTopics,
        preferences: updatedPreferences,
        summary: metadata.summary || contact.summary
      });

      logger.info(`Successfully updated database context engine values for chat: ${chat.whatsappId}`);
    } catch (err: any) {
      logger.error(`Error parsing JSON response in refreshContext: ${err.message}. Raw: ${response.content}`);
    }
  }
}
