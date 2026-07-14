import { PermissionMap } from './permission-map';

export type RoleDomainProps = {
  id?: string;
  name: string;
  description?: string;
  identifier: string;
  defaultPermissions?: PermissionMap;
};

export class RoleDomain {
  id?: string;
  name: string;
  description?: string;
  identifier: string;
  defaultPermissions?: PermissionMap;

  constructor(props: RoleDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.description = props.description;
    this.identifier = props.identifier;
    this.defaultPermissions = props.defaultPermissions;
  }
}
