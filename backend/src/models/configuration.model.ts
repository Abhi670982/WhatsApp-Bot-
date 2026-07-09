import { Schema, model, Document } from 'mongoose';

export interface IConfiguration extends Document {
  key: string;
  operatingMode: 'learning' | 'assist' | 'auto';
  autoReplyFilters: {
    whitelistContacts: string[];
    blacklistContacts: string[];
    allowGroups: boolean;
    quietHoursStart: string; // "HH:MM"
    quietHoursEnd: string;   // "HH:MM"
  };
  minDelaySeconds: number;
  maxDelaySeconds: number;
  grokConfig: {
    model: string;
    temperature: number;
    maxContextTokens: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

const ConfigurationSchema = new Schema<IConfiguration>({
  key: { type: String, required: true, unique: true, default: 'system_config' },
  operatingMode: { 
    type: String, 
    enum: ['learning', 'assist', 'auto'], 
    default: 'learning' 
  },
  autoReplyFilters: {
    whitelistContacts: { type: [String], default: [] },
    blacklistContacts: { type: [String], default: [] },
    allowGroups: { type: Boolean, default: false },
    quietHoursStart: { type: String, default: '' },
    quietHoursEnd: { type: String, default: '' }
  },
  minDelaySeconds: { type: Number, default: 3 },
  maxDelaySeconds: { type: Number, default: 15 },
  grokConfig: {
    model: { type: String, default: 'gemini-2.5-flash' },
    temperature: { type: Number, default: 0.7 },
    maxContextTokens: { type: Number, default: 4000 }
  }
}, { timestamps: true });

export const ConfigurationModel = model<IConfiguration>('Configuration', ConfigurationSchema);
