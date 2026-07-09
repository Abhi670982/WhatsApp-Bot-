import { Server } from 'socket.io';
import { ChatRepository, ContactRepository, MessageRepository, ConfigurationRepository, AnalyticsRepository, ReplyRepository } from '../repositories';
import { logger } from './logger.service';
import { AIService } from './ai/ai.service';
import { WhatsAppService } from './whatsapp.service';
import os from 'os';

export class DashboardService {
  private io: Server;
  private aiService: AIService;
  private whatsappService: WhatsAppService;
  private chatRepo = new ChatRepository();
  private contactRepo = new ContactRepository();
  private messageRepo = new MessageRepository();
  private configRepo = new ConfigurationRepository();
  private analyticsRepo = new AnalyticsRepository();
  private replyRepo = new ReplyRepository();

  constructor(io: Server, aiService: AIService, whatsappService: WhatsAppService) {
    this.io = io;
    this.aiService = aiService;
    this.whatsappService = whatsappService;
  }

  async getDashboardData() {
    const activeChatsCount = await this.chatRepo.count();
    const config = await this.configRepo.getSystemConfig() || await this.configRepo.create({ key: 'system_config' });
    
    const today = new Date().toISOString().split('T')[0];
    let stats = await this.analyticsRepo.getByDate(today);
    if (!stats) {
      stats = await this.analyticsRepo.create({ date: today });
    }
    
    // Fetch last 15 reply decisions
    const recentReplies = await this.replyRepo.find({}, 15, { createdAt: -1 });

    // Fetch active chats sorted by latest message
    const chats = await this.chatRepo.find({}, 50, { lastMessageTimestamp: -1 });
    const formattedChats = await Promise.all(chats.map(async (c) => {
      const contact = await this.contactRepo.findById(c.contactId.toString());
      const messages = await this.messageRepo.getRecentMessages(c._id, 1);
      
      // Get any pending drafts for this chat
      const activeDrafts = await this.replyRepo.find({ chatId: c._id, status: 'draft' }, 1, { createdAt: -1 });
      
      return {
        id: c._id,
        whatsappId: c.whatsappId,
        contactId: c.contactId.toString(),
        name: contact?.name || contact?.pushname || 'Unknown',
        nickname: contact?.nickname || '',
        relationship: contact?.relationshipType || 'unknown',
        preferences: contact?.preferences || [],
        topicsDiscussed: contact?.topicsDiscussed || [],
        mood: c.mood,
        topic: c.currentTopic,
        summary: c.summary,
        lastMessage: messages.length > 0 ? messages[0].content : '',
        lastMessageTime: c.lastMessageTimestamp,
        pendingDraft: activeDrafts.length > 0 ? {
          replyRecordId: activeDrafts[0]._id,
          aiDraftContent: activeDrafts[0].aiDraftContent,
          reasoning: activeDrafts[0].decisionReasoning
        } : null
      };
    }));

    // Collect system statistics
    const memoryUsage = process.memoryUsage();
    const totalMsgCount = await this.messageRepo.count();
    
    const system = {
      uptime: process.uptime(),
      memory: {
        rss: Math.round(memoryUsage.rss / 1024 / 1024),
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024),
      },
      cpu: os.loadavg(),
      platform: os.platform(),
      nodeVersion: process.version,
      totalMessagesInDB: totalMsgCount
    };

    // AI Provider telemetry
    const aiTelemetry = this.aiService.getProviderMetadata();

    // WhatsApp status
    const whatsappStatus = this.whatsappService.getConnectionState();

    return {
      activeChatsCount,
      config,
      stats,
      chats: formattedChats,
      recentReplies,
      system,
      ai: aiTelemetry,
      whatsapp: whatsappStatus
    };
  }

  async broadcastDashboardState() {
    try {
      const data = await this.getDashboardData();
      this.io.emit('dashboard_state', data);
    } catch (err: any) {
      logger.error('Failed to broadcast dashboard state:', err.message);
    }
  }

  async broadcastSystemStats() {
    const today = new Date().toISOString().split('T')[0];
    const stats = await this.analyticsRepo.getByDate(today);
    if (stats) {
      this.io.emit('stats_update', stats);
    }
  }
}
