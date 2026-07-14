export type DepartmentDomainProps = {
  id?: string;
  name: string;
  parentDepartmentId?: string;
  headEmployeeId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class DepartmentDomain {
  id?: string;
  name: string;
  parentDepartmentId?: string;
  headEmployeeId?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: DepartmentDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.parentDepartmentId = props.parentDepartmentId;
    this.headEmployeeId = props.headEmployeeId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }
}
