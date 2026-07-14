import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { ExperienceSlabJobConfigService } from '../config/experience-slab-job.config';
import { ExperienceSlabTransitionService } from '../services/experience-slab-transition.service';

const JOB_NAME = 'experience-slab-transition';

@Injectable()
export class ExperienceSlabTransitionJob implements OnModuleInit {
  private readonly logger = new Logger(ExperienceSlabTransitionJob.name);

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly jobConfigService: ExperienceSlabJobConfigService,
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly experienceSlabTransitionService: ExperienceSlabTransitionService,
  ) {}

  onModuleInit(): void {
    const config = this.jobConfigService.getConfig();
    const job = new CronJob(config.cron, () => {
      void this.handleScheduledRun();
    });

    this.schedulerRegistry.addCronJob(JOB_NAME, job);
    job.start();

    this.logger.log(
      `Registered experience slab transition cron enabled=${config.enabled} schedule="${config.cron}"`,
    );
  }

  async handleScheduledRun(): Promise<void> {
    const config = this.jobConfigService.getConfig();

    if (!config.enabled) {
      this.logger.debug('Experience slab transition job is disabled');
      return;
    }

    const today = new Date();
    const policies =
      await this.leavePolicyRepository.findActivePoliciesForYearEndAllocation(
        today,
      );

    if (policies.length === 0) {
      this.logger.debug(
        'No active leave policies eligible for experience slab transition',
      );
      return;
    }

    this.logger.log(
      `Starting experience slab transition for ${policies.length} policies`,
    );

    for (const policy of policies) {
      try {
        await this.experienceSlabTransitionService.runForPolicy(policy.id, {
          trigger: 'scheduled',
          asOfDate: today,
        });
      } catch (error) {
        this.logger.error(
          `Scheduled experience slab transition failed policyId="${policy.id}"`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }
}
