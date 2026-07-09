import mongoose from 'mongoose';
import { logger } from '../services/logger.service';

export const connectDatabase = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/abhi-ai';
  logger.info('Connecting to MongoDB...');
  try {
    await mongoose.connect(uri);
    logger.info('Database connection established successfully.');
  } catch (err: any) {
    logger.error('Failed to connect to MongoDB:', { error: err.message });
    process.exit(1);
  }
};
