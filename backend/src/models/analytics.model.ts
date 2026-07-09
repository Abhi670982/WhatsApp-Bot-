import { Schema, model, Document } from 'mongoose';

export interface IAnalytics extends Document {
  date: string; // YYYY-MM-DD format
  apiCalls: number;
  tokensUsed: number;
  messagesReceived: number;
  repliesGenerated: number;
  repliesSent: number;
  averageLatencyMs: number;
  learningScoreSum: number;
  learningCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const AnalyticsSchema = new Schema<IAnalytics>({
  date: { type: String, required: true, unique: true, index: true },
  apiCalls: { type: Number, default: 0 },
  tokensUsed: { type: Number, default: 0 },
  messagesReceived: { type: Number, default: 0 },
  repliesGenerated: { type: Number, default: 0 },
  repliesSent: { type: Number, default: 0 },
  averageLatencyMs: { type: Number, default: 0 },
  learningScoreSum: { type: Number, default: 0 },
  learningCount: { type: Number, default: 0 }
}, { timestamps: true });

export const AnalyticsModel = model<IAnalytics>('Analytics', AnalyticsSchema);
