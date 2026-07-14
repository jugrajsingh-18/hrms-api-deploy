import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { PermissionMap } from '../../domain/permission-map';
import { RoleEntity } from '../entities/role.entity';
import { RoleUserPermissionEntity } from '../entities/role-user-permission.entity';
import { UserEntity } from '../../../user/infrastructure/entities/user.entity';

export type RoleAssignmentRecord = {
  assignment: RoleUserPermissionEntity;
  role: RoleEntity;
};

export type ReplaceRoleAssignmentInput = {
  roleId: string;
  permissions?: PermissionMap | null;
};

@Injectable()
export class RoleUserPermissionRepository {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(RoleUserPermissionEntity)
    private readonly assignmentRepository: Repository<RoleUserPermissionEntity>,
    @InjectRepository(RoleEntity)
    private readonly roleRepository: Repository<RoleEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  async userExists(userId: string): Promise<boolean> {
    return this.userRepository.exists({ where: { id: userId } });
  }

  async findRolesByIds(roleIds: string[]): Promise<RoleEntity[]> {
    if (!roleIds.length) return [];
    return this.roleRepository.find({ where: { id: In(roleIds) } });
  }

  async findByUserId(userId: string): Promise<RoleAssignmentRecord[]> {
    const assignments = await this.assignmentRepository.find({
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    const roles = await this.findRolesByIds(
      assignments.map((assignment) => assignment.roleId),
    );
    const rolesById = new Map(roles.map((role) => [role.id, role]));

    return assignments.flatMap((assignment) => {
      const role = rolesById.get(assignment.roleId);
      return role ? [{ assignment, role }] : [];
    });
  }

  async findRoleIdsByUserId(userId: string): Promise<string[]> {
    const assignments = await this.assignmentRepository.find({
      select: { roleId: true },
      where: { userId },
      order: { createdAt: 'ASC' },
    });
    return assignments.map((assignment) => assignment.roleId);
  }

  /**
   * Clears stored permission overrides for every user assigned this role
   * so effective permissions come from the role's defaultPermissions.
   */
  async clearPermissionOverridesForRole(
    roleId: string,
    actorId?: string,
    manager?: EntityManager,
  ): Promise<number> {
    const repository = manager
      ? manager.getRepository(RoleUserPermissionEntity)
      : this.assignmentRepository;

    const result = await repository.update(
      { roleId },
      {
        permissions: null,
        updatedBy: actorId,
      },
    );

    return result.affected ?? 0;
  }

  async replaceUserAssignments(
    userId: string,
    assignments: ReplaceRoleAssignmentInput[],
    actorId?: string,
    manager?: EntityManager,
  ): Promise<void> {
    const replace = async (entityManager: EntityManager): Promise<void> => {
      await entityManager.delete(RoleUserPermissionEntity, { userId });

      if (!assignments.length) {
        return;
      }

      const repository = entityManager.getRepository(RoleUserPermissionEntity);
      await repository.save(
        assignments.map((assignment) =>
          repository.create({
            userId,
            roleId: assignment.roleId,
            permissions: assignment.permissions ?? null,
            createdBy: actorId,
            updatedBy: actorId,
          }),
        ),
      );
    };

    if (manager) {
      await replace(manager);
      return;
    }

    await this.dataSource.transaction(replace);
  }
}
