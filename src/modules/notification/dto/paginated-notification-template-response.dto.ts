import { ApiProperty } from '@nestjs/swagger';
import { NotificationTemplateResponseDto } from './notification-template-response.dto';

export class PaginatedNotificationTemplateResponseDto {
  @ApiProperty({ type: [NotificationTemplateResponseDto] })
  data: NotificationTemplateResponseDto[];

  @ApiProperty()
  total: number;

  @ApiProperty()
  page: number;

  @ApiProperty()
  limit: number;

  @ApiProperty()
  totalPages: number;
}
