import { ApiProperty } from '@nestjs/swagger';

export class NotificationMarkResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  isRead: boolean;

  @ApiProperty({ nullable: true })
  readAt?: Date | null;
}
