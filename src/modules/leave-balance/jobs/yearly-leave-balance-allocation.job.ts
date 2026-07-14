import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { LeaveAllocationJobConfigService } from '../config/leave-allocation-job.config';
import { LeavePolicyRepository } from '../../leave-policy/infrastructure/repositories/leave-policy.repository';
import { YearlyLeaveBalanceAllocationService } from '../services/yearly-leave-balance-allocation.service';

const JOB_NAME = 'yearly-leave-balance-allocation';

@Injectable()
export class YearlyLeaveBalanceAllocationJob implements OnModuleInit {
  private readonly logger = new Logger(YearlyLeaveBalanceAllocationJob.name);

  constructor(
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly jobConfigService: LeaveAllocationJobConfigService,
    private readonly leavePolicyRepository: LeavePolicyRepository,
    private readonly yearlyAllocationService: YearlyLeaveBalanceAllocationService,
  ) {}

  onModuleInit(): void {
    const config = this.jobConfigService.getConfig();
    const job = new CronJob(config.cron, () => {
      void this.handleScheduledRun();
    });

    this.schedulerRegistry.addCronJob(JOB_NAME, job);
    job.start();

    this.logger.log(
      `Registered yearly leave allocation cron enabled=${config.enabled} schedule="${config.cron}"`,
    );
  }

  async handleScheduledRun(): Promise<void> {
    const config = this.jobConfigService.getConfig();

    if (!config.enabled) {
      this.logger.debug('Yearly leave allocation job is disabled');
      return;
    }

    const today = new Date();
    const policies =
      await this.leavePolicyRepository.findActivePoliciesForYearEndAllocation(
        today,
      );

    if (policies.length === 0) {
      this.logger.debug(
        'No active leave policies eligible for year-end allocation',
      );
      return;
    }

    this.logger.log(
      `Starting year-end leave allocation for ${policies.length} policies`,
    );

    for (const policy of policies) {
      try {
        await this.yearlyAllocationService.runForPolicy(policy.id, {
          trigger: 'scheduled',
          asOfDate: today,
          targetYear: today.getFullYear(),
        });
      } catch (error) {
        this.logger.error(
          `Scheduled yearly allocation failed policyId="${policy.id}"`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }
}
