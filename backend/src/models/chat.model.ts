import { Schema, model, Document, Types } from 'mongoose';

export interface IChat extends Document {
  whatsappId: string;
  contactId: Types.ObjectId;
  summary: string;
  currentTopic: string;
  peopleMentioned: string[];
  pendingQuestions: string[];
  mood: string;
  relationship: string;
  currentIntent: string;
  lastMessageTimestamp: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ChatSchema = new Schema<IChat>({
  whatsappId: { type: String, required: true, unique: true, index: true },
  contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
  summary: { type: String, default: '' },
  currentTopic: { type: String, default: '' },
  peopleMentioned: { type: [String], default: [] },
  pendingQuestions: { type: [String], default: [] },
  mood: { type: String, default: 'neutral' },
  relationship: { type: String, default: 'unknown' },
  currentIntent: { type: String, default: '' },
  lastMessageTimestamp: { type: Date, default: Date.now }
}, { timestamps: true });

export const ChatModel = model<IChat>('Chat', ChatSchema);
