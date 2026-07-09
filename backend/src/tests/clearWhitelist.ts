import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db';
import { ConfigurationRepository } from '../repositories';

async function run() {
  await connectDatabase();
  const configRepo = new ConfigurationRepository();
  const config = await configRepo.getSystemConfig();
  if (config) {
    await configRepo.updateOne(
      { key: 'system_config' },
      { $set: { 'autoReplyFilters.whitelistContacts': [] } }
    );
    console.log('Successfully cleared whitelist contacts. All personal chats will now auto-reply!');
  }
  await mongoose.connection.close();
}

run().catch(console.error);
