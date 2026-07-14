import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventQueueProcessorService } from './event-queue-processor.service';
import { NotificationQueueProcessorService } from './notification-queue-processor.service';

@Injectable()
export class NotificationJobRunnerService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(NotificationJobRunnerService.name);
  private eventInterval?: NodeJS.Timeout;
  private notificationInterval?: NodeJS.Timeout;

  constructor(
    private readonly eventQueueProcessorService: EventQueueProcessorService,
    private readonly notificationQueueProcessorService: NotificationQueueProcessorService,
    private readonly configService: ConfigService,
  ) {}

  onApplicationBootstrap(): void {
    const jobsEnabled =
      this.configService.get<string>('NOTIFICATION_JOBS_ENABLED', 'false') ===
      'true';

    if (!jobsEnabled) {
      return;
    }

    const eventIntervalMs = Number(
      this.configService.get('EVENT_QUEUE_PROCESSOR_INTERVAL_MS', '30000'),
    );
    const notificationIntervalMs = Number(
      this.configService.get(
        'NOTIFICATION_QUEUE_PROCESSOR_INTERVAL_MS',
        '30000',
      ),
    );

    this.eventInterval = setInterval(() => {
      void this.eventQueueProcessorService.processPendingEvents();
    }, eventIntervalMs);
    this.eventInterval.unref?.();

    this.notificationInterval = setInterval(() => {
      void this.notificationQueueProcessorService.processPendingNotifications();
    }, notificationIntervalMs);
    this.notificationInterval.unref?.();

    void this.eventQueueProcessorService.processPendingEvents();
    void this.notificationQueueProcessorService.processPendingNotifications();
    this.logger.log('Notification background jobs started');
  }

  onModuleDestroy(): void {
    if (this.eventInterval) {
      clearInterval(this.eventInterval);
    }
    if (this.notificationInterval) {
      clearInterval(this.notificationInterval);
    }
  }
}
