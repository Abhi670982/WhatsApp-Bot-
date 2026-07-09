import { AnalyticsRepository } from '../repositories';
import { logger } from './logger.service';

export class AnalyticsService {
  private analyticsRepo = new AnalyticsRepository();

  async logApiUsage(tokens: number, latencyMs: number) {
    const today = new Date().toISOString().split('T')[0];
    try {
      let stats = await this.analyticsRepo.getByDate(today);
      if (!stats) {
        stats = await this.analyticsRepo.create({ date: today });
      }

      const totalCalls = stats.apiCalls + 1;
      const avgLatency = Math.round(
        (stats.averageLatencyMs * stats.apiCalls + latencyMs) / totalCalls
      );

      await this.analyticsRepo.updateOne(
        { date: today },
        {
          $inc: { apiCalls: 1, tokensUsed: tokens },
          $set: { averageLatencyMs: avgLatency }
        }
      );
    } catch (err: any) {
      logger.error('Failed to log API usage in Analytics:', err.message);
    }
  }

  async logMessageReceived() {
    const today = new Date().toISOString().split('T')[0];
    try {
      await this.analyticsRepo.updateOne({ date: today }, { $inc: { messagesReceived: 1 } }, { upsert: true });
    } catch (err: any) {
      logger.error('Failed to log message reception in Analytics:', err.message);
    }
  }

  async logReplyGenerated() {
    const today = new Date().toISOString().split('T')[0];
    try {
      await this.analyticsRepo.updateOne({ date: today }, { $inc: { repliesGenerated: 1 } }, { upsert: true });
    } catch (err: any) {
      logger.error('Failed to log reply generation in Analytics:', err.message);
    }
  }

  async logReplySent() {
    const today = new Date().toISOString().split('T')[0];
    try {
      await this.analyticsRepo.updateOne({ date: today }, { $inc: { repliesSent: 1 } }, { upsert: true });
    } catch (err: any) {
      logger.error('Failed to log reply transmission in Analytics:', err.message);
    }
  }

  async logLearningSimilarity(score: number) {
    const today = new Date().toISOString().split('T')[0];
    try {
      await this.analyticsRepo.updateOne(
        { date: today },
        { $inc: { learningScoreSum: score, learningCount: 1 } },
        { upsert: true }
      );
    } catch (err: any) {
      logger.error('Failed to log learning similarity in Analytics:', err.message);
    }
  }
}
export const analyticsService = new AnalyticsService();
