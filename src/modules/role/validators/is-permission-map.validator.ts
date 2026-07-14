import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { getPermissionMapError } from '../domain/permission-map';

@ValidatorConstraint({ name: 'isPermissionMap', async: false })
export class IsPermissionMapConstraint
  implements ValidatorConstraintInterface
{
  validate(value: unknown): boolean {
    return getPermissionMapError(value) === undefined;
  }

  defaultMessage(args: ValidationArguments): string {
    return getPermissionMapError(args.value) ?? 'Invalid permission map';
  }
}

export function IsPermissionMap(
  validationOptions?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      target: target.constructor,
      propertyName: propertyName.toString(),
      options: validationOptions,
      constraints: [],
      validator: IsPermissionMapConstraint,
    });
  };
}
