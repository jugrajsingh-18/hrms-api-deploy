import {
  CandidateStatus,
  CandidateSubStatus,
} from './candidate-status.enum';

export type CandidateDomainProps = {
  id?: string;
  name: string;
  email: string;
  contact: string;
  candidateAppliedFor?: string;
  leadSource?: string;
  experience: string;
  filePath?: string;
  currentJobLocation?: string;
  noticePeriod?: string;
  currentOrganization?: string;
  currentCTC?: string;
  expectedCTC?: string;
  previousPosition?: string;
  refName?: string;
  status?: CandidateStatus;
  subStatus?: CandidateSubStatus;
  additionalInfo?: string;
  boardIds?: string[];
  assigneeIds?: string[];
  candidateAccessUserIds?: string[];
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;
};

export class CandidateDomain {
  id?: string;
  name: string;
  email: string;
  contact: string;
  candidateAppliedFor?: string;
  leadSource?: string;
  experience: string;
  filePath?: string;
  currentJobLocation?: string;
  noticePeriod?: string;
  currentOrganization?: string;
  currentCTC?: string;
  expectedCTC?: string;
  previousPosition?: string;
  refName?: string;
  status?: CandidateStatus;
  subStatus?: CandidateSubStatus;
  additionalInfo?: string;
  boardIds: string[];
  assigneeIds: string[];
  candidateAccessUserIds: string[];
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  deletedBy?: string;

  constructor(props: CandidateDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.email = props.email;
    this.contact = props.contact;
    this.candidateAppliedFor = props.candidateAppliedFor;
    this.leadSource = props.leadSource;
    this.experience = props.experience;
    this.filePath = props.filePath;
    this.currentJobLocation = props.currentJobLocation;
    this.noticePeriod = props.noticePeriod;
    this.currentOrganization = props.currentOrganization;
    this.currentCTC = props.currentCTC;
    this.expectedCTC = props.expectedCTC;
    this.previousPosition = props.previousPosition;
    this.refName = props.refName;
    this.status = props.status;
    this.subStatus = props.subStatus;
    this.additionalInfo = props.additionalInfo;
    this.boardIds = props.boardIds ?? [];
    this.assigneeIds = props.assigneeIds ?? [];
    this.candidateAccessUserIds = props.candidateAccessUserIds ?? [];
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
    this.createdBy = props.createdBy;
    this.updatedBy = props.updatedBy;
    this.deletedBy = props.deletedBy;
  }
}
