export enum CandidateStatus {
  TODO = 'Todo',
  IN_PROGRESS = 'In Progress',
  CLOSE = 'Close',
}

export enum CandidateSubStatus {
  TODO = 'Todo',
  HR_REVIEW = 'HR review',
  DEPARTMENT_REVIEW = 'Department review',
  NOT_APPEARED = 'Not appeared',
  INTERVIEW_REVIEW_1 = 'Interview review 1',
  INTERVIEW_DONE_1 = 'Interview done 1',
  INTERVIEW_REVIEW_2 = 'Interview review 2',
  INTERVIEW_DONE_2 = 'Interview done 2',
  INTERVIEW_REVIEW_3 = 'Interview review 3',
  INTERVIEW_DONE_3 = 'Interview done 3',
  INTERVIEW_REVIEW_4 = 'Interview review 4',
  INTERVIEW_DONE_4 = 'Interview done 4',
  INTERVIEW_REVIEW_5 = 'Interview review 5',
  INTERVIEW_DONE_5 = 'Interview done 5',
  ON_HOLD = 'On hold',
  REJECTED = 'Rejected',
  HIRED = 'Hired',
  CANCELLED = 'Cancelled',
}

export const CANDIDATE_SUB_STATUS_BY_STATUS: Record<
  CandidateStatus,
  CandidateSubStatus[]
> = {
  [CandidateStatus.TODO]: [CandidateSubStatus.TODO],
  [CandidateStatus.IN_PROGRESS]: [
    CandidateSubStatus.HR_REVIEW,
    CandidateSubStatus.DEPARTMENT_REVIEW,
    CandidateSubStatus.NOT_APPEARED,
    CandidateSubStatus.INTERVIEW_REVIEW_1,
    CandidateSubStatus.INTERVIEW_DONE_1,
    CandidateSubStatus.INTERVIEW_REVIEW_2,
    CandidateSubStatus.INTERVIEW_DONE_2,
    CandidateSubStatus.INTERVIEW_REVIEW_3,
    CandidateSubStatus.INTERVIEW_DONE_3,
    CandidateSubStatus.INTERVIEW_REVIEW_4,
    CandidateSubStatus.INTERVIEW_DONE_4,
    CandidateSubStatus.INTERVIEW_REVIEW_5,
    CandidateSubStatus.INTERVIEW_DONE_5,
    CandidateSubStatus.ON_HOLD,
  ],
  [CandidateStatus.CLOSE]: [
    CandidateSubStatus.REJECTED,
    CandidateSubStatus.HIRED,
    CandidateSubStatus.CANCELLED,
  ],
};

export function getCandidateStatusForSubStatus(
  subStatus: CandidateSubStatus,
): CandidateStatus {
  const matchedEntry = Object.entries(CANDIDATE_SUB_STATUS_BY_STATUS).find(
    ([, subStatuses]) => subStatuses.includes(subStatus),
  );

  return matchedEntry?.[0] as CandidateStatus;
}
