import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

type JsonRecord = Record<string, unknown>;

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'mongo_ref_id', nullable: true })
  mongoRefId?: string;

  @Column({ nullable: true })
  username?: string;

  @Column({ name: 'work_email', unique: true })
  workEmail: string;

  @Column({ name: 'employee_code', unique: true, nullable: true })
  employeeCode?: string;

  @Column({ name: 'password_hash', select: false })
  passwordHash: string;

  @Column({ name: 'is_super_admin', default: false })
  isSuperAdmin: boolean;

  @Column({ name: 'department_id', type: 'uuid', nullable: true })
  departmentId?: string;

  @Column({ name: 'designation_id', type: 'uuid', nullable: true })
  designationId?: string;

  @Column({ name: 'manager_id', type: 'uuid', nullable: true })
  managerId?: string;

  @Column({ name: 'source_of_hire', nullable: true })
  sourceOfHire?: string;

  @Column({ name: 'employment_type', nullable: true })
  employmentType?: string;

  @Column({ name: 'employment_status', nullable: true })
  employmentStatus?: string;

  @Column({ name: 'joining_date', type: 'date', nullable: true })
  joiningDate?: string;

  @Column({ name: 'probation_end_date', type: 'date', nullable: true })
  probationEndDate?: string;

  @Column({ name: 'confirmation_date', type: 'date', nullable: true })
  confirmationDate?: string;

  @Column({ name: 'last_working_day', type: 'date', nullable: true })
  lastWorkingDay?: string;

  @Column({ name: 'work_location', nullable: true })
  workLocation?: string;

  @Column({ name: 'first_name', length: 100 })
  firstName: string;

  @Column({ name: 'last_name', length: 100 })
  lastName: string;

  @Column({ name: 'personal_email', length: 255, nullable: true })
  personalEmail?: string;

  @Column({ name: 'personal_phone', length: 20, nullable: true })
  personalPhone?: string;

  @Column({ name: 'date_of_birth', type: 'date', nullable: true })
  dateOfBirth?: string;

  @Column({ nullable: true })
  gender?: string;

  @Column({ name: 'marital_status', nullable: true })
  maritalStatus?: string;

  @Column({ name: 'personal_details', type: 'jsonb', nullable: true })
  personalDetails?: JsonRecord;

  @Column({ name: 'work_experience', type: 'jsonb', nullable: true })
  workExperience?: JsonRecord;

  @Column({ name: 'education_details', type: 'jsonb', nullable: true })
  educationDetails?: JsonRecord;

  @Column({ type: 'jsonb', nullable: true })
  dependent?: JsonRecord;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy?: string;

  @Column({ name: 'updated_by', type: 'uuid', nullable: true })
  updatedBy?: string;

  @Column({ name: 'deleted_by', type: 'uuid', nullable: true })
  deletedBy?: string;
}
