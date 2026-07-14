import { RoleDomain } from '../domain/role.domain';
import { parsePermissionMap } from '../domain/permission-map';
import { CreateRoleDto } from '../dto/create-role.dto';
import { RoleResponseDto } from '../dto/role-response.dto';
import { UpdateRoleDto } from '../dto/update-role.dto';
import { RoleEntity } from '../infrastructure/entities/role.entity';

export class RoleMapper {
  static fromDto(dto: CreateRoleDto): RoleDomain {
    return new RoleDomain({
      name: dto.name,
      description: dto.description,
      identifier: dto.identifier,
      defaultPermissions: dto.defaultPermissions,
    });
  }

  static toDomain(entity: RoleEntity): RoleDomain {
    return new RoleDomain({
      id: entity.id,
      name: entity.name,
      description: entity.description,
      identifier: entity.identifier,
      defaultPermissions: parsePermissionMap(entity.defaultPermissions),
    });
  }

  static toEntity(domain: RoleDomain): RoleEntity {
    const entity = new RoleEntity();
    entity.id = domain.id ?? entity.id;
    entity.name = domain.name;
    entity.description = domain.description;
    entity.identifier = domain.identifier;
    entity.defaultPermissions = domain.defaultPermissions;
    return entity;
  }

  static toUpdateEntity(dto: UpdateRoleDto): Partial<RoleEntity> {
    const entity: Partial<RoleEntity> = {};

    if (dto.name !== undefined) entity.name = dto.name;
    if (dto.description !== undefined) entity.description = dto.description;
    if (dto.identifier !== undefined) entity.identifier = dto.identifier;
    if (dto.defaultPermissions !== undefined) {
      entity.defaultPermissions = dto.defaultPermissions;
    }

    return entity;
  }

  static toResponse(domain: RoleDomain): RoleResponseDto {
    return {
      id: domain.id ?? '',
      name: domain.name,
      description: domain.description,
      identifier: domain.identifier,
      defaultPermissions: domain.defaultPermissions,
    };
  }
}
