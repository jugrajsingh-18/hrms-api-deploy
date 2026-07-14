import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { PermissionMap } from '../../domain/permission-map';

@Entity({ name: 'roles' })
export class RoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ unique: true })
  identifier: string;

  @Column({ name: 'default_permissions', type: 'jsonb', nullable: true })
  defaultPermissions?: PermissionMap;
}
