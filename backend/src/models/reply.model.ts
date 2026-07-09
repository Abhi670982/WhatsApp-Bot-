import { Schema, model, Document, Types } from 'mongoose';

export interface IReply extends Document {
  messageId: Types.ObjectId;
  chatId: Types.ObjectId;
  aiDraftContent: string;
  actualSentContent: string;
  status: 'draft' | 'approved' | 'rejected' | 'autosent' | 'ignored' | 'learning_logged';
  decisionReasoning: string;
  latencyMs: number;
  tokensUsed: number;
  sentAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ReplySchema = new Schema<IReply>({
  messageId: { type: Schema.Types.ObjectId, ref: 'Message', required: true, index: true },
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true },
  aiDraftContent: { type: String, required: true },
  actualSentContent: { type: String, default: '' },
  status: { 
    type: String, 
    enum: ['draft', 'approved', 'rejected', 'autosent', 'ignored', 'learning_logged'], 
    default: 'draft' 
  },
  decisionReasoning: { type: String, default: '' },
  latencyMs: { type: Number, default: 0 },
  tokensUsed: { type: Number, default: 0 },
  sentAt: { type: Date }
}, { timestamps: true });

export const ReplyModel = model<IReply>('Reply', ReplySchema);
