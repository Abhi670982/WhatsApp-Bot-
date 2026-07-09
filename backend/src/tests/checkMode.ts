import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db';
import { ConfigurationRepository } from '../repositories';

async function check() {
  await connectDatabase();
  const configRepo = new ConfigurationRepository();
  const config = await configRepo.getSystemConfig();
  console.log('\n--- MongoDB Current Configuration ---');
  console.log('Operating Mode:', config?.operatingMode);
  console.log('Whitelist Contacts:', config?.autoReplyFilters?.whitelistContacts);
  console.log('Blacklist Contacts:', config?.autoReplyFilters?.blacklistContacts);
  console.log('Allow Groups:', config?.autoReplyFilters?.allowGroups);
  console.log('Min Delay (Seconds):', config?.minDelaySeconds);
  console.log('Max Delay (Seconds):', config?.maxDelaySeconds);
  console.log('AI Model Configured:', config?.grokConfig?.model);
  console.log('-------------------------------------\n');
  await mongoose.connection.close();
}

check().catch(console.error);
