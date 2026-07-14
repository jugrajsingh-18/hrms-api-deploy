import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CandidateStatus,
  CandidateSubStatus,
} from '../domain/candidate-status.enum';

export class CandidateNamedReferenceDto {
  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  id: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  name?: string;
}

export class CandidateResponseDto {
  @ApiProperty({ example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32' })
  id: string;

  @ApiProperty({ example: 'Alex Morgan' })
  name: string;

  @ApiProperty({ example: 'alex.morgan@example.com' })
  email: string;

  @ApiProperty({ example: '+91-9876543210' })
  contact: string;

  @ApiPropertyOptional({ example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32' })
  candidateAppliedFor?: string;

  @ApiPropertyOptional({ example: 'Senior Backend Engineer' })
  candidateAppliedForName?: string;

  @ApiPropertyOptional({ example: 'LinkedIn' })
  leadSource?: string;

  @ApiProperty({ example: 5.5 })
  experience: string;

  filePath?: string;

  @ApiPropertyOptional({ example: 'Ahmedabad' })
  currentJobLocation?: string;

  @ApiPropertyOptional({ example: 30 })
  noticePeriod?: string;

  @ApiPropertyOptional({ example: 'Blobstation' })
  currentOrganization?: string;

  @ApiPropertyOptional({ example: 12.5 })
  currentCTC?: string;

  @ApiPropertyOptional({ example: 18 })
  expectedCTC?: string;

  @ApiPropertyOptional({ example: 'Software Engineer' })
  previousPosition?: string;

  @ApiPropertyOptional({ example: 'Riya Shah' })
  refName?: string;

  @ApiPropertyOptional({ enum: CandidateStatus, example: CandidateStatus.TODO })
  status?: CandidateStatus;

  @ApiPropertyOptional({
    enum: CandidateSubStatus,
    example: CandidateSubStatus.HR_REVIEW,
  })
  subStatus?: CandidateSubStatus;

  @ApiPropertyOptional({ example: 'Prefers hybrid role and can join in 30 days.' })
  additionalInfo?: string;

  @ApiPropertyOptional({
    type: [CandidateNamedReferenceDto],
    example: [{ id: 'engineering', name: 'Engineering' }],
  })
  boards?: CandidateNamedReferenceDto[];

  @ApiProperty({
    type: [CandidateNamedReferenceDto],
    example: [{ id: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d', name: 'Jay Thakker' }],
  })
  assignees: CandidateNamedReferenceDto[];

  @ApiProperty({
    type: [CandidateNamedReferenceDto],
    example: [{ id: 'c0d3024b-a167-4b6c-a18a-32d54d656f81', name: 'Riya Shah' }],
  })
  candidateAccess: CandidateNamedReferenceDto[];

  @ApiProperty({ example: '2026-06-18T10:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-06-18T10:30:00.000Z' })
  updatedAt: Date;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  createdBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  createdByName?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  updatedBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  updatedByName?: string;

  @ApiPropertyOptional({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  deletedBy?: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  deletedByName?: string;
}
