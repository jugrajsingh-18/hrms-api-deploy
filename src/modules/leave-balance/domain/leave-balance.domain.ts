export type LeaveBalanceEmployeeSnapshot = {
  id: string;
  fullName: string;
  employeeCode?: string;
  departmentId?: string;
};

export type LeaveBalanceLeaveTypeSnapshot = {
  id: string;
  name: string;
  code: string;
  colorHex?: string;
};

export type LeaveBalancePolicySnapshot = {
  id: string;
  name: string;
  leaveTypeId: string;
};

export class LeaveBalanceDomain {
  id?: string;
  userId: string;
  leavePolicyId: string;
  year: number;
  allocatedDays: number;
  carryForwardDays: number;
  usedDays: number;
  remainingDays?: number;
  createdAt?: Date;
  updatedAt?: Date;
  createdBy?: string;
  updatedBy?: string;
  employee?: LeaveBalanceEmployeeSnapshot;
  leaveType?: LeaveBalanceLeaveTypeSnapshot;
  leavePolicy?: LeaveBalancePolicySnapshot;

  constructor(props: Partial<LeaveBalanceDomain> & Pick<LeaveBalanceDomain, 'userId' | 'leavePolicyId' | 'year'>) {
    Object.assign(this, props);
    this.allocatedDays = props.allocatedDays ?? 0;
    this.carryForwardDays = props.carryForwardDays ?? 0;
    this.usedDays = props.usedDays ?? 0;
  }
}

export class EmployeeBalanceSummaryDomain {
  userId: string;
  fullName: string;
  employeeCode?: string;
  departmentId?: string;
  year: number;
  totalRemainingDays: number;
  leaveTypeCount: number;

  constructor(
    props: Pick<
      EmployeeBalanceSummaryDomain,
      | 'userId'
      | 'fullName'
      | 'year'
      | 'totalRemainingDays'
      | 'leaveTypeCount'
    > &
      Partial<EmployeeBalanceSummaryDomain>,
  ) {
    Object.assign(this, props);
  }
}
