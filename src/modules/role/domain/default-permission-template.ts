import { PermissionMap } from './permission-map';

export const DEFAULT_PERMISSION_TEMPLATE_KEY = 'default';

const CRUD_ACTIONS = {
  read: false,
  create: false,
  update: false,
  delete: false,
} as const;

export const DEFAULT_PERMISSION_TEMPLATE: PermissionMap = {
  user_management: {
    status: false,
    permissions: {
      users: { ...CRUD_ACTIONS },
      roles: { ...CRUD_ACTIONS },
    },
  },
  audit_logs: {
    status: false,
    permissions: {
      logs: { read: false },
    },
  },
  people: {
    status: false,
    permissions: {
      employees: { ...CRUD_ACTIONS },
      departments: { ...CRUD_ACTIONS },
      designations: { ...CRUD_ACTIONS },
      tickets: { ...CRUD_ACTIONS },
      announcements: { ...CRUD_ACTIONS },
    },
  },
  leave_management: {
    status: false,
    permissions: {
      leave_type: { ...CRUD_ACTIONS },
      leave_policy: {
        ...CRUD_ACTIONS,
        update_status: false,
      },
      leave_balance: {
        read: false,
        read_team: false,
        read_all: false,
        allocate: false,
        adjust: false,
      },
      leave_application: {
        create: false,
        read: false,
        read_team: false,
        read_all: false,
        update: false,
        cancel: false,
        approve: false,
      },
      holidays: { ...CRUD_ACTIONS },
    },
  },
  notifications: {
    status: false,
    permissions: {
      templates: { ...CRUD_ACTIONS },
    },
  },
  assets: {
    status: false,
    permissions: {
      inventory: { ...CRUD_ACTIONS },
      assignments: { ...CRUD_ACTIONS },
    },
  },
  documents: {
    status: false,
    permissions: {
      documents: { ...CRUD_ACTIONS },
      workflows: { ...CRUD_ACTIONS },
    },
  },
  job_portal: {
    status: false,
    permissions: {
      boards: { ...CRUD_ACTIONS },
      candidates: { ...CRUD_ACTIONS },
      jobs: { ...CRUD_ACTIONS },
    },
  },
};
