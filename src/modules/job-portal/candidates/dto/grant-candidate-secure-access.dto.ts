import { ArrayMinSize, ArrayUnique, IsArray, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GrantCandidateSecureAccessDto {
  @ApiProperty({
    type: [String],
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
    ],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  userIds: string[];
}

export class ReplaceCandidateSecureAccessDto {
  @ApiProperty({
    type: [String],
    example: [
      '550e8400-e29b-41d4-a716-446655440000',
      '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
    ],
    description:
      'Full replacement list of user UUIDs that should retain secure access. Send an empty array to revoke all secure access.',
  })
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  userIds: string[];
}
