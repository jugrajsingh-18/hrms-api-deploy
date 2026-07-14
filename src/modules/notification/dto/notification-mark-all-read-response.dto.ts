import { ApiProperty } from '@nestjs/swagger';

export class NotificationMarkAllReadResponseDto {
  @ApiProperty()
  updatedCount: number;
}
