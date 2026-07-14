import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventQueueEntity } from './infrastructure/entities/event-queue.entity';
import { EventQueueRepository } from './infrastructure/repositories/event-queue.repository';

@Module({
  imports: [TypeOrmModule.forFeature([EventQueueEntity])],
  providers: [EventQueueRepository],
  exports: [EventQueueRepository],
})
export class EventQueueModule {}
