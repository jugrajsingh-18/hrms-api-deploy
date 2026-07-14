import { EventQueueEntity } from '../infrastructure/entities/event-queue.entity';

export interface JobPortalEventHandler {
  readonly supportedType: string;
  process(event: EventQueueEntity): Promise<void>;
}
