import { BaseRepository } from './base.repository';
import { UserModel, IUser } from '../models/user.model';
import { ContactModel, IContact } from '../models/contact.model';
import { ChatModel, IChat } from '../models/chat.model';
import { MessageModel, IMessage } from '../models/message.model';
import { ReplyModel, IReply } from '../models/reply.model';
import { LearningModel, ILearning } from '../models/learning.model';
import { ConfigurationModel, IConfiguration } from '../models/configuration.model';
import { LogModel, ILog } from '../models/log.model';
import { AnalyticsModel, IAnalytics } from '../models/analytics.model';

export class UserRepository extends BaseRepository<IUser> {
  constructor() {
    super(UserModel);
  }
  async getByUsername(username: string): Promise<IUser | null> {
    return this.findOne({ username });
  }
}

export class ContactRepository extends BaseRepository<IContact> {
  constructor() {
    super(ContactModel);
  }
  async getByWhatsappId(whatsappId: string): Promise<IContact | null> {
    return this.findOne({ whatsappId });
  }
}

export class ChatRepository extends BaseRepository<IChat> {
  constructor() {
    super(ChatModel);
  }
  async getByWhatsappId(whatsappId: string): Promise<IChat | null> {
    return this.findOne({ whatsappId });
  }
}

export class MessageRepository extends BaseRepository<IMessage> {
  constructor() {
    super(MessageModel);
  }
  async getRecentMessages(chatId: string, limit: number): Promise<IMessage[]> {
    return this.find({ chatId }, limit, { timestamp: 1 }); // chronological order
  }
  async getByWhatsappMsgId(whatsappMsgId: string): Promise<IMessage | null> {
    return this.findOne({ whatsappMsgId });
  }
}

export class ReplyRepository extends BaseRepository<IReply> {
  constructor() {
    super(ReplyModel);
  }
  async getByMessageId(messageId: string): Promise<IReply | null> {
    return this.findOne({ messageId });
  }
}

export class LearningRepository extends BaseRepository<ILearning> {
  constructor() {
    super(LearningModel);
  }
}

export class ConfigurationRepository extends BaseRepository<IConfiguration> {
  constructor() {
    super(ConfigurationModel);
  }
  async getSystemConfig(): Promise<IConfiguration | null> {
    return this.findOne({ key: 'system_config' });
  }
}

export class LogRepository extends BaseRepository<ILog> {
  constructor() {
    super(LogModel);
  }
}

export class AnalyticsRepository extends BaseRepository<IAnalytics> {
  constructor() {
    super(AnalyticsModel);
  }
  async getByDate(date: string): Promise<IAnalytics | null> {
    return this.findOne({ date });
  }
}
