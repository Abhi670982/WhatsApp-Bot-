import { Schema, model, Document } from 'mongoose';

export interface IUser extends Document {
  username: string;
  personalityProfile: {
    emojiFrequency: number;        // 0 to 1
    averageReplyLength: number;     // word count
    formalityScore: number;         // 0 (slang/casual) to 1 (formal)
    abbreviationBias: number;       // 0 to 1
    commonPhrases: string[];
    commonKeywords: string[];
    punctuationHabits: {
      useExclamation: number;      // 0 to 1
      useEllipsis: number;         // 0 to 1
      useDoubleQuestion: number;   // 0 to 1
    };
    humourFrequency: number;       // 0 to 1
    greetingPatterns: string[];
    signoffPatterns: string[];
    replyTimingAvgSeconds: number;
    languageMixing: number;        // 0 to 1 (Hinglish mix rate)
  };
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>({
  username: { type: String, required: true, unique: true },
  personalityProfile: {
    emojiFrequency: { type: Number, default: 0.5 },
    averageReplyLength: { type: Number, default: 10 },
    formalityScore: { type: Number, default: 0.3 },
    abbreviationBias: { type: Number, default: 0.5 },
    commonPhrases: { type: [String], default: [] },
    commonKeywords: { type: [String], default: [] },
    punctuationHabits: {
      useExclamation: { type: Number, default: 0.5 },
      useEllipsis: { type: Number, default: 0.2 },
      useDoubleQuestion: { type: Number, default: 0.1 }
    },
    humourFrequency: { type: Number, default: 0.3 },
    greetingPatterns: { type: [String], default: [] },
    signoffPatterns: { type: [String], default: [] },
    replyTimingAvgSeconds: { type: Number, default: 10 },
    languageMixing: { type: Number, default: 0.2 }
  }
}, { timestamps: true });

export const UserModel = model<IUser>('User', UserSchema);
