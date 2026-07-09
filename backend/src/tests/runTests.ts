import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { connectDatabase } from '../config/db';
import { MemoryService } from '../services/memory.service';
import { ReplyEngine } from '../services/replyEngine.service';
import { AIService } from '../services/ai/ai.service';
import { logger } from '../services/logger.service';

// Mocking AI Service to avoid making network requests during tests
class MockAIService extends AIService {
  async generateChatCompletion(messages: any[], temp?: number, tokens?: number, jsonMode?: boolean) {
    if (jsonMode) {
      return {
        content: JSON.stringify({
          shouldReply: true,
          action: 'reply',
          reaction: '',
          draftReply: 'Hey there! I am tests. (MOCK)',
          reasoning: 'Testing mock evaluation'
        }),
        promptTokens: 5,
        completionTokens: 5,
        provider: 'Mock',
        model: 'mock-model'
      };
    }
    return {
      content: 'Hey there! (MOCK)',
      promptTokens: 5,
      completionTokens: 5,
      provider: 'Mock',
      model: 'mock-model'
    };
  }
}

async function runTests() {
  logger.info('--- Starting Abhi AI Integration Tests ---');
  
  // Connect to test database
  process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/abhi-ai-tests';
  await connectDatabase();

  const mockAI = new MockAIService();
  const memoryService = new MemoryService(mockAI);
  const replyEngine = new ReplyEngine(mockAI);

  try {
    // 1. Create Contact and Chat
    logger.info('Test 1: Creating database records...');
    const testWhatsappId = '123456789@c.us';
    const { contact, chat } = await memoryService.getOrCreateContactAndChat(testWhatsappId, 'Test Abhi User', 'TestPush');

    if (!contact || !chat || contact.whatsappId !== testWhatsappId) {
      throw new Error('Failed to create or find Contact and Chat records.');
    }
    logger.info('Test 1 Passed: DB Records created.');

    // 2. Save Message
    logger.info('Test 2: Saving message to database...');
    const testMsg = await memoryService.saveMessage(chat._id, {
      whatsappMsgId: 'test_msg_unique_101',
      senderId: testWhatsappId,
      senderName: 'Test Abhi User',
      content: 'Hey! Are you online?',
      timestamp: new Date(),
      isFromMe: false
    });

    const history = await memoryService.getChatHistory(chat._id);
    if (history.length === 0 || history[0].content !== 'Hey! Are you online?') {
      throw new Error('Message was not correctly saved or retrieved.');
    }
    logger.info('Test 2 Passed: Message saved and retrieved.');

    // 3. Build Context Prompt
    logger.info('Test 3: Compiling Context Prompt block...');
    const contextPrompt = await memoryService.buildContextPrompt(testWhatsappId);
    if (!contextPrompt.includes('Hey! Are you online?') || !contextPrompt.includes('CONVERSATION CONTEXT ENGINE')) {
      throw new Error('Context prompt does not match target specifications.');
    }
    logger.info('Test 3 Passed: Context prompt compiled.');

    // 4. Test Smart Reply Engine
    logger.info('Test 4: Testing Smart Reply Engine output...');
    const evaluation = await replyEngine.evaluateAndDraftReply(
      testWhatsappId,
      contextPrompt,
      testMsg._id.toString(),
      chat._id.toString()
    );

    if (!evaluation.shouldReply || evaluation.draftReply !== 'Hey there! I am tests. (MOCK)') {
      throw new Error('Smart Reply evaluation returned invalid answers.');
    }
    logger.info(`Test 4 Passed: Suggested reply: "${evaluation.draftReply}".`);

    logger.info('--- All Integration Tests Completed Successfully! ---');
  } catch (err: any) {
    logger.error('Test Execution Failed:', { error: err.message });
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    logger.info('Database connection closed.');
  }
}

runTests();
