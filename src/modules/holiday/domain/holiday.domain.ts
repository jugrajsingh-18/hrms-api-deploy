export type HolidayDomainProps = {
  id?: string;
  name: string;
  holidayDate: Date;
  year: number;
  isActive?: boolean;
  isOptional?: boolean;
  isCalendarSynced?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class HolidayDomain {
  id?: string;
  name: string;
  holidayDate: Date;
  year: number;
  isActive: boolean;
  isOptional: boolean;
  isCalendarSynced?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: HolidayDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.holidayDate = props.holidayDate;
    this.year = props.year;
    this.isActive = props.isActive ?? true;
    this.isOptional = props.isOptional ?? false;
    this.isCalendarSynced = props.isCalendarSynced ?? false;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }

  isUpcoming(): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.holidayDate > today;
  }

  isPast(): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return this.holidayDate < today;
  }
}
