export type UserJsonRecord = Record<string, unknown>;

export type UserDomainProps = {
  id?: string;
  username?: string;
  workEmail: string;
  employeeCode?: string;
  firstName: string;
  lastName: string;
  passwordHash: string;
  isSuperAdmin: boolean;
  departmentId?: string;
  designationId?: string;
  managerId?: string;
  sourceOfHire?: string;
  employmentType?: string;
  employmentStatus?: string;
  joiningDate?: string;
  probationEndDate?: string;
  confirmationDate?: string;
  lastWorkingDay?: string;
  workLocation?: string;
  personalEmail?: string;
  personalPhone?: string;
  dateOfBirth?: string;
  gender?: string;
  maritalStatus?: string;
  personalDetails?: UserJsonRecord;
  workExperience?: UserJsonRecord;
  educationDetails?: UserJsonRecord;
  dependent?: UserJsonRecord;
  lastLoginAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class UserDomain {
  id?: string;
  username?: string;
  workEmail: string;
  employeeCode?: string;
  firstName: string;
  lastName: string;
  passwordHash: string;
  isSuperAdmin: boolean;
  departmentId?: string;
  designationId?: string;
  managerId?: string;
  sourceOfHire?: string;
  employmentType?: string;
  employmentStatus?: string;
  joiningDate?: string;
  probationEndDate?: string;
  confirmationDate?: string;
  lastWorkingDay?: string;
  workLocation?: string;
  personalEmail?: string;
  personalPhone?: string;
  dateOfBirth?: string;
  gender?: string;
  maritalStatus?: string;
  personalDetails?: UserJsonRecord;
  workExperience?: UserJsonRecord;
  educationDetails?: UserJsonRecord;
  dependent?: UserJsonRecord;
  lastLoginAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: UserDomainProps) {
    this.id = props.id;
    this.username = props.username;
    this.workEmail = props.workEmail;
    this.employeeCode = props.employeeCode;
    this.firstName = props.firstName;
    this.lastName = props.lastName;
    this.passwordHash = props.passwordHash;
    this.isSuperAdmin = props.isSuperAdmin;
    this.departmentId = props.departmentId;
    this.designationId = props.designationId;
    this.managerId = props.managerId;
    this.sourceOfHire = props.sourceOfHire;
    this.employmentType = props.employmentType;
    this.employmentStatus = props.employmentStatus;
    this.joiningDate = props.joiningDate;
    this.probationEndDate = props.probationEndDate;
    this.confirmationDate = props.confirmationDate;
    this.lastWorkingDay = props.lastWorkingDay;
    this.workLocation = props.workLocation;
    this.personalEmail = props.personalEmail;
    this.personalPhone = props.personalPhone;
    this.dateOfBirth = props.dateOfBirth;
    this.gender = props.gender;
    this.maritalStatus = props.maritalStatus;
    this.personalDetails = props.personalDetails;
    this.workExperience = props.workExperience;
    this.educationDetails = props.educationDetails;
    this.dependent = props.dependent;
    this.lastLoginAt = props.lastLoginAt;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }

  getFullName(): string {
    return `${this.firstName} ${this.lastName}`.trim();
  }
}
