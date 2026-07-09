import { Schema, model, Document } from 'mongoose';

export interface ILog extends Document {
  level: string;
  message: string;
  meta: any;
  timestamp: Date;
}

const LogSchema = new Schema<ILog>({
  level: { type: String, required: true, index: true },
  message: { type: String, required: true },
  meta: { type: Schema.Types.Mixed, default: {} },
  timestamp: { type: Date, default: Date.now, index: true }
});

export const LogModel = model<ILog>('Log', LogSchema);
