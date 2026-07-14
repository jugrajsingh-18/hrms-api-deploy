import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type LeaveAllocationJobConfig = {
  enabled: boolean;
  cron: string;
  batchSize: number;
};

@Injectable()
export class LeaveAllocationJobConfigService {
  constructor(private readonly configService: ConfigService) {}

  getConfig(): LeaveAllocationJobConfig {
    const batchSize = Number(
      this.configService.get<string>('LEAVE_ALLOCATION_BATCH_SIZE', '100'),
    );

    if (!Number.isInteger(batchSize) || batchSize <= 0) {
      throw new Error('LEAVE_ALLOCATION_BATCH_SIZE must be a positive integer');
    }

    const enabledRaw = this.configService.get<string>(
      'LEAVE_ALLOCATION_JOB_ENABLED',
      'true',
    );
    const enabled = enabledRaw.toLowerCase() !== 'false';

    return {
      enabled,
      cron: this.configService.get<string>(
        'LEAVE_ALLOCATION_CRON',
        '0 17 31 12 *',
      )!,
      batchSize,
    };
  }
}
