import { Schema, model, Document, Types } from 'mongoose';

export interface IMessage extends Document {
  chatId: Types.ObjectId;
  whatsappMsgId: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: Date;
  isFromMe: boolean;
  serializedData: any;
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>({
  chatId: { type: Schema.Types.ObjectId, ref: 'Chat', required: true, index: true },
  whatsappMsgId: { type: String, required: true, unique: true, index: true },
  senderId: { type: String, required: true },
  senderName: { type: String, default: '' },
  content: { type: String, required: true },
  timestamp: { type: Date, required: true, index: true },
  isFromMe: { type: Boolean, required: true },
  serializedData: { type: Schema.Types.Mixed, default: null }
}, { timestamps: true });

export const MessageModel = model<IMessage>('Message', MessageSchema);
