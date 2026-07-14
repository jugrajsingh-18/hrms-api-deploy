import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import { UserResponseDto } from '../dto/user-response.dto';
import { UserDomain } from '../domain/user.domain';
import { UserEntity } from '../infrastructure/entities/user.entity';

export class UserMapper {
  static fromDto(dto: CreateUserDto, passwordHash: string): UserDomain {
    return new UserDomain({
      username: dto.username,
      workEmail: dto.workEmail,
      employeeCode: dto.employeeCode,
      firstName: dto.firstName,
      lastName: dto.lastName,
      passwordHash,
      isSuperAdmin: false,
      departmentId: dto.departmentId,
      designationId: dto.designationId,
      managerId: dto.managerId,
      sourceOfHire: dto.sourceOfHire,
      employmentType: dto.employmentType,
      employmentStatus: dto.employmentStatus,
      joiningDate: dto.joiningDate,
      probationEndDate: dto.probationEndDate,
      confirmationDate: dto.confirmationDate,
      lastWorkingDay: dto.lastWorkingDay,
      workLocation: dto.workLocation,
      personalEmail: dto.personalEmail,
      personalPhone: dto.personalPhone,
      dateOfBirth: dto.dateOfBirth,
      gender: dto.gender,
      maritalStatus: dto.maritalStatus,
      personalDetails: dto.personalDetails,
      workExperience: dto.workExperience,
      educationDetails: dto.educationDetails,
      dependent: dto.dependent,
    });
  }

  static toDomain(entity: UserEntity): UserDomain {
    return new UserDomain({
      id: entity.id,
      username: entity.username,
      workEmail: entity.workEmail,
      employeeCode: entity.employeeCode,
      firstName: entity.firstName,
      lastName: entity.lastName,
      passwordHash: entity.passwordHash,
      isSuperAdmin: entity.isSuperAdmin,
      departmentId: entity.departmentId,
      designationId: entity.designationId,
      managerId: entity.managerId,
      sourceOfHire: entity.sourceOfHire,
      employmentType: entity.employmentType,
      employmentStatus: entity.employmentStatus,
      joiningDate: entity.joiningDate,
      probationEndDate: entity.probationEndDate,
      confirmationDate: entity.confirmationDate,
      lastWorkingDay: entity.lastWorkingDay,
      workLocation: entity.workLocation,
      personalEmail: entity.personalEmail,
      personalPhone: entity.personalPhone,
      dateOfBirth: entity.dateOfBirth,
      gender: entity.gender,
      maritalStatus: entity.maritalStatus,
      personalDetails: entity.personalDetails,
      workExperience: entity.workExperience,
      educationDetails: entity.educationDetails,
      dependent: entity.dependent,
      lastLoginAt: entity.lastLoginAt,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      createdBy: entity.createdBy,
      updatedBy: entity.updatedBy,
      deletedBy: entity.deletedBy,
    });
  }

  static toEntity(domain: UserDomain): UserEntity {
    const entity = new UserEntity();
    entity.id = domain.id ?? entity.id;
    entity.username = domain.username;
    entity.workEmail = domain.workEmail;
    entity.employeeCode = domain.employeeCode;
    entity.firstName = domain.firstName;
    entity.lastName = domain.lastName;
    entity.passwordHash = domain.passwordHash;
    entity.isSuperAdmin = domain.isSuperAdmin;
    entity.departmentId = domain.departmentId;
    entity.designationId = domain.designationId;
    entity.managerId = domain.managerId;
    entity.sourceOfHire = domain.sourceOfHire;
    entity.employmentType = domain.employmentType;
    entity.employmentStatus = domain.employmentStatus;
    entity.joiningDate = domain.joiningDate;
    entity.probationEndDate = domain.probationEndDate;
    entity.confirmationDate = domain.confirmationDate;
    entity.lastWorkingDay = domain.lastWorkingDay;
    entity.workLocation = domain.workLocation;
    entity.personalEmail = domain.personalEmail;
    entity.personalPhone = domain.personalPhone;
    entity.dateOfBirth = domain.dateOfBirth;
    entity.gender = domain.gender;
    entity.maritalStatus = domain.maritalStatus;
    entity.personalDetails = domain.personalDetails;
    entity.workExperience = domain.workExperience;
    entity.educationDetails = domain.educationDetails;
    entity.dependent = domain.dependent;
    entity.createdBy = domain.createdBy;
    entity.updatedBy = domain.updatedBy;
    entity.deletedBy = domain.deletedBy;
    return entity;
  }

  static toUpdateEntity(
    dto: UpdateUserDto,
    passwordHash?: string,
    updatedBy?: string,
  ): Partial<UserEntity> {
    const entity: Partial<UserEntity> = {};

    if (dto.username !== undefined) entity.username = dto.username;
    if (dto.workEmail !== undefined) entity.workEmail = dto.workEmail;
    if (dto.employeeCode !== undefined) entity.employeeCode = dto.employeeCode;
    if (dto.firstName !== undefined) entity.firstName = dto.firstName;
    if (dto.lastName !== undefined) entity.lastName = dto.lastName;
    if (passwordHash !== undefined) entity.passwordHash = passwordHash;
    if (dto.departmentId !== undefined) entity.departmentId = dto.departmentId;
    if (dto.designationId !== undefined) {
      entity.designationId = dto.designationId;
    }
    if (dto.managerId !== undefined) entity.managerId = dto.managerId;
    if (dto.sourceOfHire !== undefined) {
      entity.sourceOfHire = dto.sourceOfHire;
    }
    if (dto.employmentType !== undefined) {
      entity.employmentType = dto.employmentType;
    }
    if (dto.employmentStatus !== undefined) {
      entity.employmentStatus = dto.employmentStatus;
    }
    if (dto.joiningDate !== undefined) entity.joiningDate = dto.joiningDate;
    if (dto.probationEndDate !== undefined) {
      entity.probationEndDate = dto.probationEndDate;
    }
    if (dto.confirmationDate !== undefined) {
      entity.confirmationDate = dto.confirmationDate;
    }
    if (dto.lastWorkingDay !== undefined) {
      entity.lastWorkingDay = dto.lastWorkingDay;
    }
    if (dto.workLocation !== undefined) {
      entity.workLocation = dto.workLocation;
    }
    if (dto.personalEmail !== undefined) {
      entity.personalEmail = dto.personalEmail;
    }
    if (dto.personalPhone !== undefined) {
      entity.personalPhone = dto.personalPhone;
    }
    if (dto.dateOfBirth !== undefined) entity.dateOfBirth = dto.dateOfBirth;
    if (dto.gender !== undefined) entity.gender = dto.gender;
    if (dto.maritalStatus !== undefined) {
      entity.maritalStatus = dto.maritalStatus;
    }
    if (dto.personalDetails !== undefined) {
      entity.personalDetails = dto.personalDetails;
    }
    if (dto.workExperience !== undefined) {
      entity.workExperience = dto.workExperience;
    }
    if (dto.educationDetails !== undefined) {
      entity.educationDetails = dto.educationDetails;
    }
    if (dto.dependent !== undefined) entity.dependent = dto.dependent;
    if (updatedBy !== undefined) entity.updatedBy = updatedBy;

    return entity;
  }

  static toResponse(domain: UserDomain): UserResponseDto {
    return {
      id: domain.id ?? '',
      workEmail: domain.workEmail,
      username: domain.username,
      employeeCode: domain.employeeCode,
      firstName: domain.firstName,
      lastName: domain.lastName,
      fullName: domain.getFullName(),
      isSuperAdmin: domain.isSuperAdmin,
      sourceOfHire: domain.sourceOfHire,
      employmentType: domain.employmentType,
      employmentStatus: domain.employmentStatus,
      departmentId: domain.departmentId,
      designationId: domain.designationId,
      managerId: domain.managerId,
      joiningDate: domain.joiningDate,
      probationEndDate: domain.probationEndDate,
      confirmationDate: domain.confirmationDate,
      lastWorkingDay: domain.lastWorkingDay,
      workLocation: domain.workLocation,
      personalEmail: domain.personalEmail,
      personalPhone: domain.personalPhone,
      dateOfBirth: domain.dateOfBirth,
      gender: domain.gender,
      maritalStatus: domain.maritalStatus,
      personalDetails: domain.personalDetails,
      workExperience: domain.workExperience,
      educationDetails: domain.educationDetails,
      dependent: domain.dependent,
      lastLoginAt: domain.lastLoginAt,
      createdAt: domain.createdAt ?? new Date(),
      updatedAt: domain.updatedAt ?? new Date(),
    };
  }
}
