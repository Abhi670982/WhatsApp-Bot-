import { Router } from 'express';
import { ChatRepository, MessageRepository, ConfigurationRepository, LogRepository, AnalyticsRepository, ReplyRepository } from '../repositories';
import { WhatsAppService } from '../services/whatsapp.service';
import { z } from 'zod';
import { logger } from '../services/logger.service';

export const createApiRouter = (whatsappService: WhatsAppService) => {
  const router = Router();
  
  const chatRepo = new ChatRepository();
  const messageRepo = new MessageRepository();
  const configRepo = new ConfigurationRepository();
  const logRepo = new LogRepository();
  const analyticsRepo = new AnalyticsRepository();

  // Zod schema for updating configuration
  const ConfigSchema = z.object({
    operatingMode: z.enum(['learning', 'assist', 'auto']),
    autoReplyFilters: z.object({
      whitelistContacts: z.array(z.string()),
      blacklistContacts: z.array(z.string()),
      allowGroups: z.boolean(),
      quietHoursStart: z.string(),
      quietHoursEnd: z.string()
    }),
    minDelaySeconds: z.number().min(0).max(60),
    maxDelaySeconds: z.number().min(0).max(120),
    grokConfig: z.object({
      model: z.string(),
      temperature: z.number().min(0).max(2),
      maxContextTokens: z.number().min(500)
    })
  });

  // GET Config
  router.get('/config', async (req, res) => {
    try {
      const config = await configRepo.getSystemConfig() || await configRepo.create({ key: 'system_config' });
      res.json(config);
    } catch (err: any) {
      logger.error('Failed to get config:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // POST Config
  router.post('/config', async (req, res) => {
    try {
      const parsed = ConfigSchema.parse(req.body);
      const updated = await configRepo.updateOne(
        { key: 'system_config' },
        { $set: parsed },
        { new: true, upsert: true }
      );
      res.json({ message: 'Configuration saved successfully', config: updated });
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: 'Validation failed', details: err.errors });
      }
      logger.error('Failed to update config:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // POST Add to Whitelist
  router.post('/config/whitelist', async (req, res) => {
    try {
      const { whatsappId } = req.body;
      const config = await configRepo.getSystemConfig() || await configRepo.create({ key: 'system_config' });
      if (!config.autoReplyFilters.whitelistContacts.includes(whatsappId)) {
        config.autoReplyFilters.whitelistContacts.push(whatsappId);
      }
      config.autoReplyFilters.blacklistContacts = config.autoReplyFilters.blacklistContacts.filter(id => id !== whatsappId);
      await configRepo.updateOne({ key: 'system_config' }, config);
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST Add to Blacklist
  router.post('/config/blacklist', async (req, res) => {
    try {
      const { whatsappId } = req.body;
      const config = await configRepo.getSystemConfig() || await configRepo.create({ key: 'system_config' });
      if (!config.autoReplyFilters.blacklistContacts.includes(whatsappId)) {
        config.autoReplyFilters.blacklistContacts.push(whatsappId);
      }
      config.autoReplyFilters.whitelistContacts = config.autoReplyFilters.whitelistContacts.filter(id => id !== whatsappId);
      await configRepo.updateOne({ key: 'system_config' }, config);
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST Remove Filters
  router.post('/config/remove-filter', async (req, res) => {
    try {
      const { whatsappId } = req.body;
      const config = await configRepo.getSystemConfig() || await configRepo.create({ key: 'system_config' });
      config.autoReplyFilters.whitelistContacts = config.autoReplyFilters.whitelistContacts.filter(id => id !== whatsappId);
      config.autoReplyFilters.blacklistContacts = config.autoReplyFilters.blacklistContacts.filter(id => id !== whatsappId);
      await configRepo.updateOne({ key: 'system_config' }, config);
      res.json({ success: true, config });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET Chats
  router.get('/chats', async (req, res) => {
    try {
      const chats = await chatRepo.find({}, 100, { lastMessageTimestamp: -1 });
      res.json(chats);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // PATCH Contact details
  router.patch('/contacts/:id', async (req, res) => {
    try {
      const contactRepo = new (require('../repositories').ContactRepository)();
      const updated = await contactRepo.update(req.params.id, req.body);
      res.json({ success: true, contact: updated });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET Messages for Chat
  router.get('/chats/:id/messages', async (req, res) => {
    try {
      const messages = await messageRepo.getRecentMessages(req.params.id, 50);
      res.json(messages);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST Approve Draft
  router.post('/replies/:id/approve', async (req, res) => {
    try {
      const { overriddenContent } = req.body;
      await whatsappService.approveAndSendDraft(req.params.id, overriddenContent);
      res.json({ success: true, message: 'Draft approved and sent.' });
    } catch (err: any) {
      logger.error(`Error approving draft reply ${req.params.id}:`, err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // POST Reject Draft
  router.post('/replies/:id/reject', async (req, res) => {
    try {
      await whatsappService.rejectDraft(req.params.id);
      res.json({ success: true, message: 'Draft rejected.' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST Manual Send
  router.post('/replies/manual-send', async (req, res) => {
    try {
      const { toChatId, content } = req.body;
      await whatsappService.sendManualMessage(toChatId, content);
      res.json({ success: true, message: 'Manual message sent.' });
    } catch (err: any) {
      logger.error('Error sending manual message:', err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // GET Logs
  router.get('/logs', async (req, res) => {
    try {
      const logs = await logRepo.find({}, 200, { timestamp: -1 });
      res.json(logs);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET Analytics
  router.get('/stats', async (req, res) => {
    try {
      const stats = await analyticsRepo.find({}, 30, { date: -1 });
      res.json(stats);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // GET Debug Screenshot
  router.get('/debug/screenshot', async (req, res) => {
    try {
      const page = (whatsappService as any).client?.pupPage;
      if (page) {
        const screenshot = await page.screenshot({ type: 'png' });
        res.setHeader('Content-Type', 'image/png');
        res.send(screenshot);
      } else {
        res.status(404).send('Puppeteer page not found or client not initialized');
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};
