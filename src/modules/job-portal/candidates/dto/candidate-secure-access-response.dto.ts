import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CandidateNamedReferenceDto } from './candidate-response.dto';

export class CandidateSecureAccessResponseDto {
  @ApiProperty({ example: 'fca8f4c1-90f0-4e18-93d7-cc91838cdb32' })
  candidateId: string;

  @ApiProperty({
    type: () => CandidateNamedReferenceDto,
    example: {
      id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Riya Shah',
    },
  })
  user: CandidateNamedReferenceDto;

  @ApiProperty({ example: '2026-07-01T10:30:00.000Z' })
  grantedAt: Date;

  @ApiProperty({ example: '9b95b68d-9a9a-44fa-a68f-e3f38f86ac6d' })
  grantedBy: string;

  @ApiPropertyOptional({ example: 'Jay Thakker' })
  grantedByName?: string;
}
