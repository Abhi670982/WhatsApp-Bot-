import winston from 'winston';
import Transport from 'winston-transport';
import { LogModel } from '../models/log.model';
import { Server } from 'socket.io';

class DBTransport extends Transport {
  constructor(opts?: any) {
    super(opts);
  }

  log(info: any, callback: () => void) {
    setImmediate(async () => {
      try {
        const { level, message, timestamp, ...meta } = info;
        await LogModel.create({
          level: level,
          message: message,
          meta: meta || {}
        });
      } catch (err) {
        console.error('Failed to log to database:', err);
      }
    });
    callback();
  }
}

let ioInstance: Server | null = null;

class SocketIOTransport extends Transport {
  constructor(opts?: any) {
    super(opts);
  }

  log(info: any, callback: () => void) {
    if (ioInstance) {
      const { level, message, timestamp, ...meta } = info;
      ioInstance.emit('system_log', {
        level: level,
        message: message,
        timestamp: timestamp || new Date(),
        meta: meta || {}
      });
    }
    callback();
  }
}

export const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new DBTransport(),
    new SocketIOTransport()
  ]
});

export const setLoggerSocketIO = (io: Server) => {
  ioInstance = io;
};
