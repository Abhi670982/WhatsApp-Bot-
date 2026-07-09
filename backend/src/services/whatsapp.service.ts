// @ts-ignore
import { Client, LocalAuth } from 'whatsapp-web.js';
import { MemoryService } from './memory.service';
import { ReplyEngine } from './replyEngine.service';
import { LearningService } from './learning.service';
import { logger } from './logger.service';
import { analyticsService } from './analytics.service';
import { ConfigurationRepository, ReplyRepository, ChatRepository } from '../repositories';
import { Server } from 'socket.io';

export class WhatsAppService {
  private client: any;
  private memoryService: MemoryService;
  private replyEngine: ReplyEngine;
  private learningService: LearningService;
  private configRepo: ConfigurationRepository;
  private replyRepo: ReplyRepository;
  private io: Server | null = null;
  
  private connectionStatus: 'DISCONNECTED' | 'INITIALIZING' | 'QR_READY' | 'CONNECTED' = 'DISCONNECTED';
  private qrCodeBase64: string = '';
  private activeTimers: Map<string, NodeJS.Timeout> = new Map();
  private processedMessages: Map<string, number> = new Map();

  // Reliability & Startup Telemetry
  private reconnectAttempts = 0;
  private maxReconnectDelay = 60000;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private startupTime = 0;

  private cleanupProcessedMessages() {
    const now = Date.now();
    for (const [msgId, timestamp] of this.processedMessages.entries()) {
      if (now - timestamp > 5 * 60 * 1000) { // 5 minutes TTL
        this.processedMessages.delete(msgId);
      }
    }
  }

  constructor(
    memoryService: MemoryService,
    replyEngine: ReplyEngine,
    learningService: LearningService
  ) {
    this.memoryService = memoryService;
    this.replyEngine = replyEngine;
    this.learningService = learningService;
    this.configRepo = new ConfigurationRepository();
    this.replyRepo = new ReplyRepository();
  }

  setSocketIO(io: Server) {
    this.io = io;
  }

  getConnectionState() {
    return {
      status: this.connectionStatus,
      qr: this.qrCodeBase64,
      startupTimeMs: this.startupTime ? Date.now() - this.startupTime : 0,
      reconnectAttempts: this.reconnectAttempts
    };
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(async () => {
      try {
        if (this.client && this.connectionStatus === 'CONNECTED') {
          const state = await this.client.getState();
          logger.info(`WhatsApp connection heartbeat check. State: ${state}`);
          if (state !== 'CONNECTED') {
            logger.warn(`Heartbeat state is not CONNECTED (${state}). Reconnecting...`);
            this.handleReconnect();
          }
        }
      } catch (err: any) {
        logger.error('WhatsApp heartbeat check error:', {
          error: err.message,
          stack: err.stack,
          timestamp: new Date().toISOString()
        });
        this.handleReconnect();
      }
    }, 30000); // 30 seconds
  }

  private stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private handleReconnect() {
    this.stopHeartbeat();
    this.connectionStatus = 'DISCONNECTED';
    this.emitState();

    const delay = Math.min(5000 * Math.pow(2, this.reconnectAttempts), this.maxReconnectDelay);
    this.reconnectAttempts++;
    logger.warn(`Reconnecting WhatsApp in ${delay / 1000}s (Attempt ${this.reconnectAttempts})...`);

    setTimeout(() => {
      this.initialize().catch(err => {
        logger.error('Failed to initialize WhatsApp on reconnect:', err.message);
      });
    }, delay);
  }

  async initialize() {
    this.startupTime = Date.now();
    logger.info('Initializing WhatsApp Web Client with Puppeteer optimizations...');
    this.connectionStatus = 'INITIALIZING';
    this.emitState();

    this.client = new Client({
      authStrategy: new LocalAuth({ dataPath: './.wwebjs_auth' }),
      puppeteer: {
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-extensions',
          '--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows',
          '--disable-renderer-backgrounding'
        ]
      }
    });

    this.client.on('qr', (qr: string) => {
      logger.info('WhatsApp QR Code generated.');
      this.connectionStatus = 'QR_READY';
      this.qrCodeBase64 = qr;
      this.emitState();
    });

    this.client.on('authenticated', () => {
      logger.info('WhatsApp client authenticated successfully.');
    });

    this.client.on('auth_failure', (msg: string) => {
      logger.error('WhatsApp authentication failed:', {
        error: msg,
        timestamp: new Date().toISOString()
      });
      this.handleReconnect();
    });

    this.client.on('ready', () => {
      logger.info('WhatsApp client is ready and connected!');
      this.connectionStatus = 'CONNECTED';
      this.qrCodeBase64 = '';
      this.reconnectAttempts = 0; // Reset reconnect counter
      this.emitState();
      this.startHeartbeat();
      
      // Seed and sync chats in the background
      this.syncExistingChats().catch((err: any) => 
        logger.error('Background chat sync failed:', {
          error: err.message,
          stack: err.stack,
          timestamp: new Date().toISOString()
        })
      );
    });

    this.client.on('disconnected', (reason: string) => {
      logger.warn('WhatsApp client was disconnected:', reason);
      this.handleReconnect();
    });

    // Unified message handler via message_create (most reliable event)
    this.client.on('message_create', async (msg: any) => {
      try {
        // Skip status updates, broadcasts, or notifications
        if (msg.from === 'status@broadcast' || msg.isStatus) return;
        // Skip non-text messages
        if (msg.type !== 'chat') return;
        // Skip empty messages
        if (!msg.body || !msg.body.trim()) return;

        // Deduplicate incoming messages using message ID and TTL
        const msgId = msg.id._serialized;
        const now = Date.now();
        if (this.processedMessages.has(msgId)) {
          return;
        }
        this.processedMessages.set(msgId, now);
        this.cleanupProcessedMessages();

        if (msg.fromMe) {
          await this.handleManualUserReply(msg);
        } else {
          await this.handleIncomingMessage(msg);
        }
      } catch (err: any) {
        logger.error('Error in unified message handler:', {
          error: err.message,
          stack: err.stack,
          messageId: msg?.id?._serialized,
          from: msg?.from,
          fromMe: msg?.fromMe,
          timestamp: new Date().toISOString()
        });
      }
    });

    this.client.initialize().catch((err: any) => {
      logger.error('Failed to boot whatsapp-web.js client:', err);
      this.connectionStatus = 'DISCONNECTED';
      this.emitState();
    });
  }

  private emitState() {
    if (this.io) {
      this.io.emit('connection_status', this.getConnectionState());
    }
  }

  private async handleIncomingMessage(msg: any) {
    const fromId = msg.from;
    
    // Ignore group chats if allowGroups is false
    const isGroup = fromId.endsWith('@g.us');
    let config = await this.configRepo.getSystemConfig();
    if (!config) {
      config = await this.configRepo.create({ key: 'system_config' });
    }

    if (isGroup && !config.autoReplyFilters.allowGroups) {
      logger.debug(`Ignoring group message from: ${fromId}`);
      return;
    }

    // Get contact profile info
    const contactInfo = await msg.getContact();
    const name = contactInfo.name || contactInfo.pushname || 'Unknown';
    const pushname = contactInfo.pushname || '';

    const { contact, chat } = await this.memoryService.getOrCreateContactAndChat(fromId, name, pushname);

    // Save incoming message in database
    const savedMsg = await this.memoryService.saveMessage(chat._id, {
      whatsappMsgId: msg.id._serialized,
      senderId: fromId,
      senderName: name,
      content: msg.body,
      timestamp: new Date(msg.timestamp * 1000),
      isFromMe: false,
      serializedData: msg.rawData
    });

    await analyticsService.logMessageReceived();

    logger.info(`Received message from ${name}: "${msg.body}"`);

    // Stream live message to dashboard
    if (this.io) {
      this.io.emit('new_message', {
        chatId: chat._id,
        message: savedMsg
      });
    }

    // Cancel any scheduled reply timer for this chat since a new message arrived
    if (this.activeTimers.has(chat._id.toString())) {
      clearTimeout(this.activeTimers.get(chat._id.toString())!);
      this.activeTimers.delete(chat._id.toString());
      logger.info(`Cancelled scheduled auto-reply for ${name} due to new incoming message.`);
    }

    // Process Smart Reply Engine evaluation
    const contextPrompt = await this.memoryService.buildContextPrompt(fromId);
    
    const evaluation = await this.replyEngine.evaluateAndDraftReply(
      fromId,
      contextPrompt,
      savedMsg._id,
      chat._id
    );

    // Notify frontend of the draft generated
    if (this.io && evaluation.draftReply) {
      this.io.emit('reply_drafted', {
        chatId: chat._id,
        replyRecordId: evaluation.replyRecordId,
        draft: evaluation.draftReply,
        action: evaluation.action,
        reasoning: evaluation.reasoning
      });
    }

    if (!evaluation.shouldReply || !evaluation.draftReply) {
      logger.info(`Smart Reply Engine decided not to reply. Action: ${evaluation.action}. Reason: ${evaluation.reasoning}`);
      return;
    }

    // Process based on Operating Mode
    const mode = config.operatingMode;
    logger.info(`Current operating mode is: ${mode.toUpperCase()}`);

    if (mode === 'auto') {
      // Check filters: check whitelist / blacklist
      const isBlacklisted = config.autoReplyFilters.blacklistContacts.includes(fromId);
      const isWhitelisted = config.autoReplyFilters.whitelistContacts.length === 0 || config.autoReplyFilters.whitelistContacts.includes(fromId);

      if (isBlacklisted || !isWhitelisted) {
        logger.info(`Auto-reply filtered out for contact ${name} due to whitelist/blacklist constraints.`);
        await this.replyRepo.update(evaluation.replyRecordId, { status: 'ignored', decisionReasoning: 'Filtered by white/blacklist' });
        return;
      }

      logger.info(`Scheduling auto-reply in ${evaluation.delaySeconds} seconds...`);
      const timer = setTimeout(async () => {
        try {
          await this.sendReplyWithTyping(fromId, evaluation.draftReply!, evaluation.replyRecordId);
        } catch (err: any) {
          logger.error('Failed to send scheduled auto-reply:', err.message);
        } finally {
          this.activeTimers.delete(chat._id.toString());
        }
      }, evaluation.delaySeconds * 1000);

      this.activeTimers.set(chat._id.toString(), timer);
    } else if (mode === 'assist') {
      // In assist mode, reply status remains 'draft', and it waits in the dashboard for manual approval.
      logger.info(`Reply drafted in ASSIST mode. Awaiting dashboard approval.`);
    } else {
      // Learning Mode
      logger.info(`Reply drafted in LEARNING mode. Logged for training. Will compare when user manual reply arrives.`);
    }
  }

  private async handleManualUserReply(msg: any) {
    const toId = msg.to;
    const { chat } = await this.memoryService.getOrCreateContactAndChat(toId);

    // Save manual message
    const savedMsg = await this.memoryService.saveMessage(chat._id, {
      whatsappMsgId: msg.id._serialized,
      senderId: 'Me',
      senderName: 'Me',
      content: msg.body,
      timestamp: new Date(msg.timestamp * 1000),
      isFromMe: true,
      serializedData: msg.rawData
    });

    if (this.io) {
      this.io.emit('new_message', {
        chatId: chat._id,
        message: savedMsg
      });
    }

    // Cancel any scheduled auto-replies because the user responded manually
    if (this.activeTimers.has(chat._id.toString())) {
      clearTimeout(this.activeTimers.get(chat._id.toString())!);
      this.activeTimers.delete(chat._id.toString());
      logger.info(`Cancelled scheduled auto-reply for chat because user sent a message manually.`);
    }

    // Retrieve the latest AI reply draft that is still pending analysis
    const drafts = await this.replyRepo.find({ chatId: chat._id, status: 'draft' }, 1, { createdAt: -1 });
    if (drafts.length > 0) {
      const pendingDraft = drafts[0];
      
      // Update draft status to indicate it has been processed for learning
      await this.replyRepo.update(pendingDraft._id, {
        status: 'learning_logged',
        actualSentContent: msg.body
      });

      // Run Learning analysis asynchronously
      this.learningService.analyzeAndLearn(chat._id, pendingDraft.aiDraftContent, msg.body)
        .catch(err => logger.error('Error running personality learning analysis:', err));
    }
  }

  async sendReplyWithTyping(toChatId: string, content: string, replyRecordId: string) {
    logger.info(`Sending reply to ${toChatId}. Content: "${content}"`);

    const wChat = await this.client.getChatById(toChatId);
    
    // Simulate natural response delays by showing typing indicator
    await wChat.sendStateTyping();
    
    // Hold typing indicator for a duration proportional to output length
    const typingDurationMs = Math.min(6000, Math.max(1500, content.length * 25));
    await new Promise(resolve => setTimeout(resolve, typingDurationMs));
    
    await wChat.clearState();

    const responseMsg = await this.client.sendMessage(toChatId, content);

    await analyticsService.logReplySent();

    // Save reply status as sent
    await this.replyRepo.update(replyRecordId, {
      status: 'autosent',
      actualSentContent: content,
      sentAt: new Date()
    });

    // Save the sent message to database messages history
    const { chat } = await this.memoryService.getOrCreateContactAndChat(toChatId);
    const savedMsg = await this.memoryService.saveMessage(chat._id, {
      whatsappMsgId: responseMsg.id._serialized,
      senderId: 'Me',
      senderName: 'Me',
      content,
      timestamp: new Date(),
      isFromMe: true,
      serializedData: responseMsg.rawData
    });

    if (this.io) {
      this.io.emit('new_message', {
        chatId: chat._id,
        message: savedMsg
      });
      // Clear draft display
      this.io.emit('reply_drafted', {
        chatId: chat._id,
        replyRecordId: null,
        draft: '',
        action: 'idle',
        reasoning: ''
      });
    }

    logger.info(`Message successfully sent to ${toChatId}`);
  }

  async approveAndSendDraft(replyRecordId: string, overriddenContent?: string) {
    const draft = await this.replyRepo.findById(replyRecordId);
    if (!draft) {
      throw new Error('Draft not found');
    }

    const chatRepo = new ChatRepository();
    const chat = await chatRepo.findById(draft.chatId.toString());
    if (!chat) {
      throw new Error('Chat not found for draft');
    }

    const finalContent = overriddenContent !== undefined ? overriddenContent : draft.aiDraftContent;

    // Send
    await this.sendReplyWithTyping(chat.whatsappId, finalContent, replyRecordId);
  }

  async rejectDraft(replyRecordId: string) {
    await this.replyRepo.update(replyRecordId, {
      status: 'rejected'
    });
  }

  async sendManualMessage(toChatId: string, content: string) {
    logger.info(`Sending manual message to ${toChatId}. Content: "${content}"`);

    const wChat = await this.client.getChatById(toChatId);
    
    // Simulate typing indicator
    await wChat.sendStateTyping();
    const typingDurationMs = Math.min(3000, Math.max(1000, content.length * 15));
    await new Promise(resolve => setTimeout(resolve, typingDurationMs));
    await wChat.clearState();

    const responseMsg = await this.client.sendMessage(toChatId, content);

    // Save the sent message to database
    const { chat } = await this.memoryService.getOrCreateContactAndChat(toChatId);
    const savedMsg = await this.memoryService.saveMessage(chat._id, {
      whatsappMsgId: responseMsg.id._serialized,
      senderId: 'Me',
      senderName: 'Me',
      content,
      timestamp: new Date(),
      isFromMe: true,
      serializedData: responseMsg.rawData
    });

    if (this.io) {
      this.io.emit('new_message', {
        chatId: chat._id,
        message: savedMsg
      });
      // Clear draft display
      this.io.emit('reply_drafted', {
        chatId: chat._id,
        replyRecordId: null,
        draft: '',
        action: 'idle',
        reasoning: ''
      });
    }

    logger.info(`Manual message successfully sent to ${toChatId}`);
  }

  private async syncExistingChats() {
    logger.info('Starting optimized sync of existing WhatsApp chats...');
    try {
      let blockedIds: string[] = [];
      try {
        const blockedContacts = await this.client.getBlockedContacts();
        blockedIds = blockedContacts.map((c: any) => c.id._serialized);
        logger.info(`Fetched ${blockedIds.length} blocked contacts from WhatsApp.`);
      } catch (err: any) {
        logger.warn('Failed to fetch blocked contacts:', err.message);
      }

      const chats = await this.client.getChats();
      logger.info(`Fetched ${chats.length} active chats from WhatsApp Web. Syncing the 20 most recent in parallel...`);

      const recentChats = chats.slice(0, 20);
      let syncCount = 0;
      
      // Batch sync in chunks of 5 for optimal performance
      const batchSize = 5;
      for (let i = 0; i < recentChats.length; i += batchSize) {
        const batch = recentChats.slice(i, i + batchSize);
        await Promise.allSettled(batch.map(async (wChat: any) => {
          if (wChat.isGroup) return;

          const whatsappId = wChat.id._serialized;
          if (blockedIds.includes(whatsappId)) return;

          const name = wChat.name || 'Unknown Contact';
          const { contact, chat } = await this.memoryService.getOrCreateContactAndChat(whatsappId, name);

          if (wChat.lastMessage && wChat.lastMessage.body) {
            const lMsg = wChat.lastMessage;
            await this.memoryService.saveMessage(chat._id, {
              whatsappMsgId: lMsg.id._serialized || `sync_${Date.now()}_${Math.round(Math.random() * 100000)}`,
              senderId: lMsg.fromMe ? 'Me' : whatsappId,
              senderName: lMsg.fromMe ? 'Me' : name,
              content: lMsg.body,
              timestamp: new Date(lMsg.timestamp * 1000),
              isFromMe: lMsg.fromMe
            });
          }
          syncCount++;
        }));
      }
      
      logger.info(`Finished syncing ${syncCount} chats successfully.`);
    } catch (err: any) {
      logger.error('Failed to sync existing WhatsApp chats:', {
        error: err.message,
        stack: err.stack,
        timestamp: new Date().toISOString()
      });
    }
  }

  async destroy() {
    logger.info('Gracefully destroying WhatsApp client and stopping heartbeat...');
    this.stopHeartbeat();
    
    for (const [chatId, timer] of this.activeTimers.entries()) {
      clearTimeout(timer);
    }
    this.activeTimers.clear();

    if (this.client) {
      try {
        await this.client.destroy();
        logger.info('WhatsApp client destroyed successfully.');
      } catch (err: any) {
        logger.error('Error destroying WhatsApp client:', {
          error: err.message,
          stack: err.stack,
          timestamp: new Date().toISOString()
        });
      }
    }
  }
}
