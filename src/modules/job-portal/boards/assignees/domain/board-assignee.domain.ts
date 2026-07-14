export type BoardAssigneeProps = {
  boardId: string;
  userId: string;
  hasSecureAccess: boolean;
  assignedAt: Date;
  assignedBy: string;
};

export class BoardAssigneeDomain {
  boardId: string;
  userId: string;
  hasSecureAccess: boolean;
  assignedAt: Date;
  assignedBy: string;

  constructor(props: BoardAssigneeProps) {
    this.boardId = props.boardId;
    this.userId = props.userId;
    this.hasSecureAccess = props.hasSecureAccess;
    this.assignedAt = props.assignedAt;
    this.assignedBy = props.assignedBy;
  }
}
