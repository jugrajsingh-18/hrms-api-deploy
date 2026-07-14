import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type ExperienceSlabJobConfig = {
  enabled: boolean;
  cron: string;
  batchSize: number;
};

@Injectable()
export class ExperienceSlabJobConfigService {
  constructor(private readonly configService: ConfigService) {}

  getConfig(): ExperienceSlabJobConfig {
    const batchSize = Number(
      this.configService.get<string>('EXPERIENCE_SLAB_BATCH_SIZE', '100'),
    );

    if (!Number.isInteger(batchSize) || batchSize <= 0) {
      throw new Error('EXPERIENCE_SLAB_BATCH_SIZE must be a positive integer');
    }

    const enabledRaw = this.configService.get<string>(
      'EXPERIENCE_SLAB_JOB_ENABLED',
      'true',
    );
    const enabled = enabledRaw.toLowerCase() !== 'false';

    return {
      enabled,
      cron: this.configService.get<string>(
        'EXPERIENCE_SLAB_CRON',
        '0 1 * * *',
      )!,
      batchSize,
    };
  }
}
