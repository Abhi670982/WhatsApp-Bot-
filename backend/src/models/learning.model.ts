import { Schema, model, Document, Types } from 'mongoose';

export interface ILearning extends Document {
  chatId: Types.ObjectId;
  aiDraftContent: string;
  userActualContent: string;
  semanticSimilarity: number;
  differencesAnalyzed: string;
  feedbackApplied: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LearningSchema = new Schema<ILearning>({
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
  aiDraftContent: { type: String, required: true },
  userActualContent: { type: String, required: true },
  semanticSimilarity: { type: Number, default: 0 },
  differencesAnalyzed: { type: String, default: '' },
  feedbackApplied: { type: Boolean, default: false }
}, { timestamps: true });

export const LearningModel = model<ILearning>('Learning', LearningSchema);
