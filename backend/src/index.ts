import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { connectDatabase } from './config/db';
import { logger, setLoggerSocketIO } from './services/logger.service';
import { createApiRouter } from './routes/api';
import { ConfigurationRepository } from './repositories';

// Services
import { AIService } from './services/ai/ai.service';
import { MemoryService } from './services/memory.service';
import { ReplyEngine } from './services/replyEngine.service';
import { LearningService } from './services/learning.service';
import { WhatsAppService } from './services/whatsapp.service';
import { DashboardService } from './services/dashboard.service';

const PORT = process.env.PORT || 5000;

async function bootstrap() {
  // Connect to Database
  await connectDatabase();

  // Sync DB Configuration with .env variables on boot
  try {
    const configRepo = new ConfigurationRepository();
    const envModel = process.env.GROK_MODEL || 'gemini-1.5-flash';
    let dbConfig = await configRepo.getSystemConfig();

    if (!dbConfig) {
      await configRepo.create({
        key: 'system_config',
        grokConfig: {
          model: envModel,
          temperature: 0.7,
          maxContextTokens: 4000
        }
      });
      logger.info(`Initialized system configuration in DB with model: ${envModel}`);
    } else if (dbConfig.grokConfig.model !== envModel) {
      await configRepo.updateOne({ key: 'system_config' }, { $set: { 'grokConfig.model': envModel } });
      logger.info(`Synced system configuration model name in DB to: ${envModel}`);
    }
  } catch (err: any) {
    logger.warn('Failed to sync DB configuration on boot:', err.message);
  }

  // Setup Server
  const app = express();
  app.use(cors({ origin: '*' }));
  app.use(express.json());

  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] }
  });

  // Connect Winston logs to Socket.IO broadcaster
  setLoggerSocketIO(io);

  // Instantiating Services (Dependency Injection pattern)
  const aiService = new AIService();
  const memoryService = new MemoryService(aiService);
  const replyEngine = new ReplyEngine(aiService);
  const learningService = new LearningService(aiService);
  
  const whatsappService = new WhatsAppService(
    memoryService,
    replyEngine,
    learningService
  );
  whatsappService.setSocketIO(io);

  const dashboardService = new DashboardService(io, aiService, whatsappService);

  // Mount APIs
  app.use('/api', createApiRouter(whatsappService));
  
  app.get('/health', (req, res) => {
    res.json({ status: 'OK', uptime: process.uptime() });
  });

  // Socket Connections Handler
  io.on('connection', async (socket) => {
    logger.info(`Dashboard client connected: ${socket.id}`);
    
    // Sync status & logs
    socket.emit('connection_status', whatsappService.getConnectionState());
    try {
      const dbState = await dashboardService.getDashboardData();
      socket.emit('dashboard_state', dbState);
    } catch (err: any) {
      logger.error('Failed to emit initial dashboard state:', err.message);
    }

    socket.on('disconnect', () => {
      logger.info(`Dashboard client disconnected: ${socket.id}`);
    });
  });

  // State Broadcaster Daemon (Runs every 6 seconds if clients are active)
  setInterval(async () => {
    if (io.sockets.sockets.size > 0) {
      await dashboardService.broadcastDashboardState();
    }
  }, 6000);

  // Boot server first (non-blocking for Puppeteer initialization)
  httpServer.listen(PORT, () => {
    logger.info(`Abhi AI Backend server running on http://localhost:${PORT}`);
    
    // Initialize WhatsApp connection in the background
    whatsappService.initialize().catch((err) => {
      logger.error('Failed to initialize WhatsApp service:', err);
    });
  });

  // Graceful shutdown handlers
  const gracefulShutdown = async (signal: string) => {
    logger.info(`Received ${signal}. Gracefully shutting down...`);
    try {
      await whatsappService.destroy();
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      logger.info('Database connection closed.');
      process.exit(0);
    } catch (err: any) {
      logger.error('Error during graceful shutdown:', err);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

bootstrap().catch(err => {
  logger.error('Application failed to bootstrap:', err);
});
