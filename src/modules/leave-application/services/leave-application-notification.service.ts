import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class LeaveApplicationNotificationService {
  private readonly logger = new Logger(LeaveApplicationNotificationService.name);

  async notifyReviewerOfCancellation(input: {
    applicationId: string;
    reviewerId?: string;
    employeeName?: string;
    cancellationReason?: string;
  }): Promise<void> {
    if (!input.reviewerId) {
      return;
    }

    this.logger.log(
      `Leave application cancelled applicationId="${input.applicationId}" reviewerId="${input.reviewerId}" employee="${input.employeeName ?? 'unknown'}" reason="${input.cancellationReason ?? 'n/a'}"`,
    );
  }
}
