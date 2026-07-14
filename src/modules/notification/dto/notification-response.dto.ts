import { ApiProperty } from '@nestjs/swagger';

export class NotificationResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  eventId: string;

  @ApiProperty()
  recipientUserId: string;

  @ApiProperty()
  type: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  message: string;

  @ApiProperty()
  subject: string;

  @ApiProperty()
  body: string;

  @ApiProperty({ nullable: true })
  linkUrl?: string | null;

  @ApiProperty()
  isRead: boolean;

  @ApiProperty({ nullable: true })
  readAt?: Date | null;

  @ApiProperty()
  createdAt: Date;
}
