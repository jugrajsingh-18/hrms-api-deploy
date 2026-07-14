export type JobOpeningDomainProps = {
  id?: string;
  name: string;
  description: string;
  isOpen: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class JobOpeningDomain {
  id?: string;
  name: string;
  description: string;
  isOpen: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: JobOpeningDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.description = props.description;
    this.isOpen = props.isOpen;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }
}
