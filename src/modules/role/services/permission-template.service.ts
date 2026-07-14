import { Injectable } from '@nestjs/common';
import {
  DEFAULT_PERMISSION_TEMPLATE,
  DEFAULT_PERMISSION_TEMPLATE_KEY,
} from '../domain/default-permission-template';
import { sortPermissionMap } from '../domain/permission-map';
import { PermissionTemplateResponseDto } from '../dto/permission-template-response.dto';

@Injectable()
export class PermissionTemplateService {
  getDefaultTemplate(): PermissionTemplateResponseDto {
    return {
      key: DEFAULT_PERMISSION_TEMPLATE_KEY,
      template: sortPermissionMap(DEFAULT_PERMISSION_TEMPLATE),
    };
  }
}
