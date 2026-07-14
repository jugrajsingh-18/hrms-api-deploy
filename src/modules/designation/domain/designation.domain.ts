export type DesignationDomainProps = {
  id?: string;
  name: string;
  departmentId: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class DesignationDomain {
  id?: string;
  name: string;
  departmentId: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: DesignationDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.departmentId = props.departmentId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }
}
