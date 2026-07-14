export type PermissionActions = Record<string, boolean>;

export type ModulePermission = {
  status: boolean;
  permissions: Record<string, PermissionActions>;
};

export type PermissionMap = Record<string, ModulePermission>;

const MODULE_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const RESOURCE_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;
const ACTION_KEY_PATTERN = /^[a-z][a-z0-9_]*$/;

/** Maps legacy flat scopes to the new module.resource layout. */
const LEGACY_SCOPE_ALIASES: Record<string, { module: string; resource: string }> =
  {
    'leave_types.types': {
      module: 'leave_management',
      resource: 'leave_type',
    },
    'people.leaves': {
      module: 'leave_management',
      resource: 'leave_application',
    },
  };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function getPermissionMapError(value: unknown): string | undefined {
  if (!isPlainObject(value)) {
    return 'Permissions must be an object';
  }

  for (const [moduleKey, moduleValue] of Object.entries(value)) {
    if (!MODULE_KEY_PATTERN.test(moduleKey)) {
      return 'Permission module keys must be lowercase identifiers';
    }
    if (!isPlainObject(moduleValue)) {
      return 'Each module must be an object with status and permissions';
    }
    if (typeof moduleValue.status !== 'boolean') {
      return 'Each module must include a boolean status field';
    }
    if (!isPlainObject(moduleValue.permissions)) {
      return 'Each module must include a permissions object';
    }

    for (const [resource, actions] of Object.entries(moduleValue.permissions)) {
      if (!RESOURCE_KEY_PATTERN.test(resource)) {
        return 'Permission resource keys must be lowercase identifiers';
      }
      if (!isPlainObject(actions)) {
        return `Module "${moduleKey}" resource "${resource}" must be an object of boolean action flags`;
      }
      if ('status' in actions) {
        return 'Resource permissions must not include a status field';
      }
      for (const [action, granted] of Object.entries(actions)) {
        if (!ACTION_KEY_PATTERN.test(action)) {
          return 'Permission action keys must be non-empty lowercase strings';
        }
        if (typeof granted !== 'boolean') {
          return 'Permission action values must be booleans';
        }
      }
    }
  }

  return undefined;
}

export function isPermissionMap(value: unknown): value is PermissionMap {
  return getPermissionMapError(value) === undefined;
}

function sortActions(actions: PermissionActions): PermissionActions {
  return Object.fromEntries(
    Object.entries(actions).sort(([a], [b]) => a.localeCompare(b)),
  );
}

function sortModulePermission(module: ModulePermission): ModulePermission {
  return {
    status: module.status,
    permissions: Object.fromEntries(
      Object.entries(module.permissions)
        .map(
          ([resource, actions]): [string, PermissionActions] => [
            resource,
            sortActions(actions),
          ],
        )
        .sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
}

export function sortPermissionMap(permissions: PermissionMap): PermissionMap {
  return Object.fromEntries(
    Object.entries(permissions)
      .map(
        ([moduleKey, moduleValue]): [string, ModulePermission] => [
          moduleKey,
          sortModulePermission(moduleValue),
        ],
      )
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

function coerceActionMap(value: unknown): PermissionActions | undefined {
  if (Array.isArray(value)) {
    const actionMap: PermissionActions = {};
    for (const action of value) {
      if (typeof action === 'string' && ACTION_KEY_PATTERN.test(action)) {
        actionMap[action] = true;
      }
    }
    return Object.keys(actionMap).length ? actionMap : undefined;
  }

  if (!isPlainObject(value)) {
    return undefined;
  }

  const actionMap: PermissionActions = {};
  for (const [action, granted] of Object.entries(value)) {
    if (action === 'status') {
      continue;
    }
    if (ACTION_KEY_PATTERN.test(action) && typeof granted === 'boolean') {
      actionMap[action] = granted;
    }
  }

  return Object.keys(actionMap).length ? actionMap : undefined;
}

function resolveLegacyScope(
  scope: string,
): { module: string; resource: string } | undefined {
  const alias = LEGACY_SCOPE_ALIASES[scope];
  if (alias) {
    return alias;
  }

  const parts = scope.split('.');
  if (parts.length !== 2) {
    return undefined;
  }
  const [moduleKey, resource] = parts;
  if (
    !MODULE_KEY_PATTERN.test(moduleKey) ||
    !RESOURCE_KEY_PATTERN.test(resource)
  ) {
    return undefined;
  }
  return { module: moduleKey, resource };
}

function isNewModuleShape(value: unknown): value is ModulePermission {
  return (
    isPlainObject(value) &&
    typeof value.status === 'boolean' &&
    isPlainObject(value.permissions)
  );
}

/**
 * Accepts the new module/status shape and the legacy flat
 * `{ "module.resource": { read: true } }` shape.
 */
export function coercePermissionMap(value: unknown): PermissionMap | undefined {
  if (!isPlainObject(value)) {
    return undefined;
  }

  const coerced: PermissionMap = {};

  for (const [key, rawValue] of Object.entries(value)) {
    if (isNewModuleShape(rawValue) && MODULE_KEY_PATTERN.test(key)) {
      const resources: Record<string, PermissionActions> = {};

      for (const [resource, actions] of Object.entries(rawValue.permissions)) {
        if (!RESOURCE_KEY_PATTERN.test(resource)) {
          continue;
        }
        const actionMap = coerceActionMap(actions);
        if (actionMap) {
          resources[resource] = actionMap;
        }
      }

      if (Object.keys(resources).length || rawValue.status) {
        coerced[key] = {
          status: rawValue.status,
          permissions: resources,
        };
      }
      continue;
    }

    // Legacy: "module.resource" -> actions
    const legacy = resolveLegacyScope(key);
    if (!legacy) {
      continue;
    }

    const actionMap = coerceActionMap(rawValue);
    if (!actionMap) {
      continue;
    }

    const existing = coerced[legacy.module] ?? {
      status: false,
      permissions: {},
    };
    const mergedActions = {
      ...(existing.permissions[legacy.resource] ?? {}),
      ...actionMap,
    };
    const hasGranted = Object.values(mergedActions).some(Boolean);

    coerced[legacy.module] = {
      status: existing.status || hasGranted,
      permissions: {
        ...existing.permissions,
        [legacy.resource]: mergedActions,
      },
    };
  }

  return Object.keys(coerced).length ? coerced : undefined;
}

/**
 * Keeps module status and only true actions for persistence.
 * Modules with status=false and no granted actions are dropped.
 */
export function normalizePermissionMap(
  permissions: PermissionMap | undefined | null,
): PermissionMap | undefined {
  if (!permissions) return undefined;

  const normalized = Object.fromEntries(
    Object.entries(permissions)
      .map(([moduleKey, moduleValue]): [string, ModulePermission] | null => {
        const resources = Object.fromEntries(
          Object.entries(moduleValue.permissions)
            .map(([resource, actions]): [string, PermissionActions] | null => {
              const granted = Object.fromEntries(
                Object.entries(actions)
                  .filter(([, value]) => value)
                  .sort(([a], [b]) => a.localeCompare(b)),
              );
              return Object.keys(granted).length
                ? [resource, granted]
                : null;
            })
            .filter(
              (entry): entry is [string, PermissionActions] => entry !== null,
            )
            .sort(([a], [b]) => a.localeCompare(b)),
        );

        if (!moduleValue.status && !Object.keys(resources).length) {
          return null;
        }

        return [
          moduleKey,
          {
            status: moduleValue.status,
            permissions: resources,
          },
        ];
      })
      .filter((entry): entry is [string, ModulePermission] => entry !== null)
      .sort(([a], [b]) => a.localeCompare(b)),
  );

  return Object.keys(normalized).length ? normalized : undefined;
}

export function parsePermissionMap(value: unknown): PermissionMap | undefined {
  return normalizePermissionMap(coercePermissionMap(value));
}

export function mergePermissionMaps(
  permissionMaps: Array<PermissionMap | undefined | null>,
): PermissionMap {
  const merged = new Map<
    string,
    { status: boolean; permissions: Map<string, Map<string, boolean>> }
  >();

  for (const permissionMap of permissionMaps) {
    if (!permissionMap) continue;

    for (const [moduleKey, moduleValue] of Object.entries(permissionMap)) {
      const existing = merged.get(moduleKey) ?? {
        status: false,
        permissions: new Map<string, Map<string, boolean>>(),
      };

      existing.status = existing.status || moduleValue.status;

      for (const [resource, actions] of Object.entries(
        moduleValue.permissions,
      )) {
        const resourceActions =
          existing.permissions.get(resource) ?? new Map<string, boolean>();
        for (const [action, granted] of Object.entries(actions)) {
          if (granted) {
            resourceActions.set(action, true);
          }
        }
        if (resourceActions.size) {
          existing.permissions.set(resource, resourceActions);
        }
      }

      merged.set(moduleKey, existing);
    }
  }

  return Object.fromEntries(
    [...merged.entries()]
      .map(([moduleKey, moduleValue]): [string, ModulePermission] => [
        moduleKey,
        {
          status: moduleValue.status,
          permissions: Object.fromEntries(
            [...moduleValue.permissions.entries()]
              .map(
                ([resource, actions]): [string, PermissionActions] => [
                  resource,
                  Object.fromEntries(
                    [...actions.entries()].sort(([a], [b]) =>
                      a.localeCompare(b),
                    ),
                  ),
                ],
              )
              .sort(([a], [b]) => a.localeCompare(b)),
          ),
        },
      ])
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}

/**
 * Flat keys for guards. Only emitted when module.status is true.
 * Example: user_management.users.read
 */
export function toPermissionKeys(permissionMap: PermissionMap): string[] {
  return Object.entries(permissionMap)
    .flatMap(([moduleKey, moduleValue]) => {
      if (!moduleValue.status) {
        return [];
      }

      return Object.entries(moduleValue.permissions).flatMap(
        ([resource, actions]) =>
          Object.entries(actions)
            .filter(([, granted]) => granted)
            .map(([action]) => `${moduleKey}.${resource}.${action}`),
      );
    })
    .sort();
}
