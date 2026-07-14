import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from './error-code.enum';

type AppErrorDefinition = {
  statusCode: HttpStatus;
};

export type AppErrorResponse = {
  code: ErrorCode;
  message: string;
  details?: unknown;
};

const APP_ERROR_DEFINITIONS: Partial<Record<ErrorCode, AppErrorDefinition>> = {
  [ErrorCode.CANDIDATE_ACCESS_DENIED]: {
    statusCode: HttpStatus.FORBIDDEN,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_DISABLED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_TARGET_AMBIGUOUS]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.AUTH_INVALID_CREDENTIALS]: {
    statusCode: HttpStatus.UNAUTHORIZED,
  },
  [ErrorCode.AUTH_INVALID_REFRESH_TOKEN]: {
    statusCode: HttpStatus.UNAUTHORIZED,
  },
  [ErrorCode.AUTH_INVALID_SESSION]: {
    statusCode: HttpStatus.UNAUTHORIZED,
  },
  [ErrorCode.AUTH_INVALID_TOKEN_TYPE]: {
    statusCode: HttpStatus.UNAUTHORIZED,
  },
  [ErrorCode.AUTH_INVALID_USER]: {
    statusCode: HttpStatus.UNAUTHORIZED,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_BOARD_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_DELETE_BLOCKED]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.CANDIDATE_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.CANDIDATE_STATUS_SUBSTATUS_INVALID]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_INVALID_DATE_RANGE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_INVALID_EXPERIENCE_RANGE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_EMAIL_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.CANDIDATE_FILE_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_INVALID_USER_REFERENCE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_RESUME_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_UPDATE_PAYLOAD_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_ASSIGNMENT_USER_INVALID]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_COMMENT_ACCESS_DENIED]: {
    statusCode: HttpStatus.FORBIDDEN,
  },
  [ErrorCode.CANDIDATE_COMMENT_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.CANDIDATE_SECURE_ACCESS_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.CANDIDATE_SECURE_ACCESS_UPDATE_PAYLOAD_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.CANDIDATE_UPDATE_PAYLOAD_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.JOB_PORTAL_BOARD_HAS_ASSIGNED_CANDIDATES]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_REQUIRED_ADMIN]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.JOB_PORTAL_BOARD_ASSIGNEE_USER_INVALID]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.JOB_PORTAL_BOARD_DISABLED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.JOB_PORTAL_BOARD_NAME_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.JOB_PORTAL_BOARD_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.JOB_PORTAL_BOARD_PROTECTED_DEFAULT]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.JOB_PORTAL_BOARD_UPDATE_EMPTY]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.JOB_INVALID_DATE_RANGE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.JOB_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.JOB_UPDATE_PAYLOAD_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.INVALID_PERMISSION_MAP]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.PERMISSION_DENIED]: {
    statusCode: HttpStatus.FORBIDDEN,
  },
  [ErrorCode.ROLE_IDENTIFIER_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.ROLE_NAME_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.ROLE_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.SUPER_ADMIN_ACCESS_REQUIRED]: {
    statusCode: HttpStatus.FORBIDDEN,
  },
  [ErrorCode.SUPER_ADMIN_CANNOT_BE_DELETED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.SUPER_ADMIN_SEED_EMPLOYEE_CODE_CONFLICT]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.SUPER_ADMIN_SEED_USERS_TABLE_MISSING]: {
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
  },
  [ErrorCode.USER_EMPLOYEE_CODE_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.USER_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.USER_ROLE_ASSIGNMENT_DUPLICATE]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.USER_WORK_EMAIL_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.HOLIDAY_INVALID_YEAR_MATCH]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.HOLIDAY_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.HOLIDAY_INVALID_DATE_RANGE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.HOLIDAY_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.LEAVE_TYPE_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.LEAVE_TYPE_INACTIVE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_TYPE_CODE_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_TYPE_COLOR_HEX_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_TYPE_NAME_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.DEPARTMENT_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.DEPARTMENT_NAME_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.DESIGNATION_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.DESIGNATION_NAME_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.NOTIFICATION_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.NOTIFICATION_TEMPLATE_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.NOTIFICATION_TEMPLATE_CODE_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.NOTIFICATION_TEMPLATE_VARIABLES_INVALID]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.HOLIDAY_CANNOT_DELETE_PAST]: {
    statusCode: HttpStatus.FORBIDDEN,
  },
  [ErrorCode.BAD_REQUEST]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },

  [ErrorCode.INVALID_YEAR_COMBINATION]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.EXTERNAL_API_ERROR]: {
    statusCode: HttpStatus.SERVICE_UNAVAILABLE,
  },
  [ErrorCode.BAD_COUNTRY_CODE]: { statusCode: HttpStatus.BAD_REQUEST },
  [ErrorCode.LEAVE_TYPE_HAS_ACTIVE_POLICIES]: {
    statusCode: HttpStatus.CONFLICT,
  },

  [ErrorCode.LEAVE_POLICY_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.LEAVE_POLICY_UPDATE_PAYLOAD_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_POLICY_INVALID_DATES]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_POLICY_INVALID_CARRY_FORWARD_DATE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_POLICY_INVALID_RULES]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_POLICY_LAST_ACTIVE_REQUIRED]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_POLICY_NAME_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_POLICY_HAS_EXISTING_BALANCES]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_POLICY_IN_USE]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_POLICY_DELETE_REQUIRES_INACTIVE_LEAVE_TYPE]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_POLICY_OUTSIDE_EFFECTIVE_PERIOD]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_POLICY_APPLY_INCOMPATIBLE_BALANCE]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_BALANCE_NOT_FOUND]: {
    statusCode: HttpStatus.NOT_FOUND,
  },
  [ErrorCode.LEAVE_BALANCE_ALREADY_EXISTS]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_BALANCE_INELIGIBLE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_BENEFIT_NOT_ELIGIBLE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_MANUAL_OVERRIDE_REASON_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_POLICY_INACTIVE]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_POLICY_OUTSIDE_YEAR]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_NO_MATCHING_SLAB]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_ADJUSTMENT_REASON_REQUIRED]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_NEGATIVE_REMAINING]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_BALANCE_INVALID_ADJUSTMENT]: {
    statusCode: HttpStatus.BAD_REQUEST,
  },
  [ErrorCode.LEAVE_ALLOCATION_JOB_ALREADY_RUNNING]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_ALLOCATION_JOB_LOCK_FAILED]: {
    statusCode: HttpStatus.CONFLICT,
  },
  [ErrorCode.LEAVE_ALLOCATION_JOB_ALREADY_COMPLETED]: {
    statusCode: HttpStatus.CONFLICT,
  },
};

export function createAppException(
  code: ErrorCode,
  message: string,
  details?: unknown,
): HttpException {
  const definition = APP_ERROR_DEFINITIONS[code] ?? {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
  };
  const response: AppErrorResponse = {
    code,
    message,
    ...(details === undefined ? {} : { details }),
  };

  return new HttpException(response, definition.statusCode);
}

export function throwAppError(
  code: ErrorCode,
  message: string,
  details?: unknown,
): never {
  throw createAppException(code, message, details);
}
