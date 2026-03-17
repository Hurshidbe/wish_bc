import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface LogContext {
  userId?: string;
  wishlistId?: string;
  itemId?: string;
  [key: string]: any;
}

export interface ActionLogParams {
  action: string;
  message: string;
  context?: LogContext;
  level?: 'log' | 'warn' | 'error';
}

@Injectable()
export class AppLogger {
  private readonly logger = new Logger('APP', { timestamp: true });
  private readonly enableDebug: boolean;

  constructor(private config: ConfigService) {
    this.enableDebug = config.get('NODE_ENV') !== 'production';
  }

  log(message: string, context?: string) {
    this.logger.log(message, context);
  }

  error(message: string, trace?: string, context?: string) {
    this.logger.error(message, trace, context);
  }

  warn(message: string, context?: string) {
    this.logger.warn(message, context);
  }

  debug(message: string, context?: string) {
    if (this.enableDebug) {
      this.logger.debug(message, context);
    }
  }

  verbose(message: string, context?: string) {
    this.logger.verbose(message, context);
  }

  logAction({ action, message, context = {}, level = 'log' }: ActionLogParams) {
    const logMessage = `[${action}] ${message}`;
    const contextStr =
      Object.keys(context).length > 0
        ? ` | Context: ${JSON.stringify(context)}`
        : '';

    if (level === 'error') {
      this.logger.error(logMessage + contextStr);
    } else if (level === 'warn') {
      this.logger.warn(logMessage + contextStr);
    } else {
      this.logger.log(logMessage + contextStr);
    }
  }

  userAction(userId: string, action: string, details?: Record<string, any>) {
    this.logAction({
      action: 'USER_ACTION',
      message: `${action}`,
      context: { userId, ...details },
    });
  }

  authAction(
    action: string,
    email: string,
    success: boolean,
    details?: Record<string, any>,
  ) {
    const level = success ? 'log' : 'warn';
    this.logAction({
      action: 'AUTH',
      message: `${action} - ${success ? 'SUCCESS' : 'FAILED'}`,
      context: { email: email.replace(/.@/, '*.@'), success, ...details },
      level,
    });
  }

  wishlistAction(
    userId: string,
    action: string,
    wishlistId: string,
    details?: Record<string, any>,
  ) {
    this.logAction({
      action: 'WISHLIST',
      message: `${action}`,
      context: { userId, wishlistId, ...details },
    });
  }

  itemAction(
    userId: string,
    action: string,
    itemId: string,
    details?: Record<string, any>,
  ) {
    this.logAction({
      action: 'ITEM',
      message: `${action}`,
      context: { userId, itemId, ...details },
    });
  }

  reservationAction(
    userId: string,
    action: string,
    itemId: string,
    details?: Record<string, any>,
  ) {
    this.logAction({
      action: 'RESERVATION',
      message: `${action}`,
      context: { userId, itemId, ...details },
    });
  }

  contributionAction(
    userId: string,
    action: string,
    itemId: string,
    amount?: number,
    details?: Record<string, any>,
  ) {
    this.logAction({
      action: 'CONTRIBUTION',
      message: `${action}`,
      context: { userId, itemId, amount, ...details },
    });
  }
}
