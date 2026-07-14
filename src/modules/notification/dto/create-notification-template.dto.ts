import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
} from 'class-validator';
import { NotificationChannel } from '../domain/notification-channel.enum';
import { JobPortalNotificationEventType } from '../domain/job-portal-notification-event-type.enum';

export class CreateNotificationTemplateDto {
  @ApiProperty({ example: 'JOB_PORTAL_CANDIDATE_ASSIGNED_TEAMS' })
  @IsString()
  code: string;

  @ApiProperty({ example: 'Candidate Assigned Teams Template' })
  @IsString()
  name: string;

  @ApiProperty({ enum: JobPortalNotificationEventType })
  @IsString()
  type: string;

  @ApiProperty({ enum: NotificationChannel })
  @IsString()
  channel: string;

  @ApiProperty({ example: 'New candidate assigned' })
  @IsString()
  subject: string;

  @ApiProperty({
    example: '{{candidateName}} has been assigned to you for {{boardName}}.',
  })
  @IsString()
  bodyHtml: string;

  @ApiProperty({ example: ['candidateName', 'boardName', 'linkUrl'] })
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  variablesJsonb: string[];

  @ApiProperty({ example: true })
  @Type(() => Boolean)
  @IsBoolean()
  isActive: boolean;

  @ApiPropertyOptional({ example: 'Used for candidate assignment on Teams.' })
  @IsOptional()
  @IsString()
  description?: string;
}
