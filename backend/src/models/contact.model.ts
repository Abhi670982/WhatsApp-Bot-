import { Schema, model, Document } from 'mongoose';

export interface IContact extends Document {
  whatsappId: string;
  name: string;
  pushname: string;
  nickname: string;
  relationshipType: 'friend' | 'family' | 'work' | 'acquaintance' | 'unknown';
  moodPreference: string;
  topicsDiscussed: string[];
  preferences: string[];
  summary: string;
  lastInteraction: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ContactSchema = new Schema<IContact>({
  whatsappId: { type: String, required: true, unique: true, index: true },
  name: { type: String, default: '' },
  pushname: { type: String, default: '' },
  nickname: { type: String, default: '' },
  relationshipType: { 
    type: String, 
    enum: ['friend', 'family', 'work', 'acquaintance', 'unknown'], 
    default: 'unknown' 
  },
  moodPreference: { type: String, default: 'friendly/neutral' },
  topicsDiscussed: { type: [String], default: [] },
  preferences: { type: [String], default: [] },
  summary: { type: String, default: '' },
  lastInteraction: { type: Date, default: Date.now }
}, { timestamps: true });

export const ContactModel = model<IContact>('Contact', ContactSchema);
