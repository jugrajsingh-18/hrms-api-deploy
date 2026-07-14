import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class NotificationTemplateResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  type: string;

  @ApiProperty()
  channel: string;

  @ApiProperty()
  subject: string;

  @ApiProperty()
  bodyHtml: string;

  @ApiProperty({ type: [String] })
  variablesJsonb: string[];

  @ApiProperty()
  isActive: boolean;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional()
  createdBy?: string;

  @ApiPropertyOptional()
  updatedBy?: string;

  @ApiPropertyOptional()
  createdByName?: string;

  @ApiPropertyOptional()
  updatedByName?: string;
}
