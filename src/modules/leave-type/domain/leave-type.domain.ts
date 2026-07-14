export type LeaveTypeDomainProps = {
  id?: string;
  name: string;
  code: string;
  isActive: boolean;
  colorHex?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class LeaveTypeDomain {
  id?: string;
  name: string;
  code: string;
  isActive: boolean;
  colorHex?: string;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: LeaveTypeDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.code = props.code;
    this.isActive = props.isActive;
    this.colorHex = props.colorHex;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }
}
