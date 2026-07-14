import type { BoardAssigneeListItemDto } from '../assignees/dto/board-assignee-response.dto';

export type BoardDomainProps = {
  id?: string;
  name: string;
  isEnabled: boolean;
  assignedCandidateCount?: number;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date | null;
  createdBy?: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  deletedBy?: string;
  deletedByName?: string;
  assignees?: BoardAssigneeListItemDto[];
  boardtotalassigneecount?: number;
  boardsecureassigneetotalcount?: number;
};

export class BoardDomain {
  id?: string;
  name: string;
  isEnabled: boolean;
  assignedCandidateCount: number;
  createdAt?: Date;
  updatedAt?: Date;
  deletedAt?: Date | null;
  createdBy?: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  deletedBy?: string;
  deletedByName?: string;
  assignees: BoardAssigneeListItemDto[];
  boardtotalassigneecount: number;
  boardsecureassigneetotalcount: number;

  constructor(props: BoardDomainProps) {
    this.id = props.id;
    this.name = props.name;
    this.isEnabled = props.isEnabled;
    this.assignedCandidateCount = props.assignedCandidateCount ?? 0;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
    this.createdBy = props.createdBy;
    this.createdByName = props.createdByName;
    this.updatedBy = props.updatedBy;
    this.updatedByName = props.updatedByName;
    this.deletedBy = props.deletedBy;
    this.deletedByName = props.deletedByName;
    this.assignees = props.assignees ?? [];
    this.boardtotalassigneecount = props.boardtotalassigneecount ?? 0;
    this.boardsecureassigneetotalcount =
      props.boardsecureassigneetotalcount ?? 0;
  }
}
