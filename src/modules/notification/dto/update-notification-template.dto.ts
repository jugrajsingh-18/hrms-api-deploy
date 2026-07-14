import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
} from 'class-validator';

export class UpdateNotificationTemplateDto {
  @ApiPropertyOptional({ example: 'JOB_PORTAL_CANDIDATE_ASSIGNED_TEAMS' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({ example: 'Candidate Assigned Teams Template' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ example: 'JOB_PORTAL_CANDIDATE_ASSIGNED' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ example: 'TEAMS' })
  @IsOptional()
  @IsString()
  channel?: string;

  @ApiPropertyOptional({ example: 'New candidate assigned' })
  @IsOptional()
  @IsString()
  subject?: string;

  @ApiPropertyOptional({
    example: '{{candidateName}} has been assigned to you for {{boardName}}.',
  })
  @IsOptional()
  @IsString()
  bodyHtml?: string;

  @ApiPropertyOptional({ example: ['candidateName', 'boardName', 'linkUrl'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  variablesJsonb?: string[];

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: 'Updated description' })
  @IsOptional()
  @IsString()
  description?: string;
}
