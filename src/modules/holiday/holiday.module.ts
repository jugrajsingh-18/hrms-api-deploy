import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HolidayEntity } from './infrastructure/entities/holiday.entity';
import { HolidayController } from './controllers/holiday.controller';
import { HolidayService } from './service/holiday.service';
import { HolidayRepository } from './infrastructure/repository/holiday.repository';
import { RoleModule } from '../role/role.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { UserRepository } from '../user/infrastructure/repositories/user.repository';
import { UserEntity } from '../user/infrastructure/entities/user.entity';
import { UserModule } from '../user/user.module';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forFeature([HolidayEntity]),
    TypeOrmModule.forFeature([UserEntity]),
    RoleModule,
    AuditLogModule,
    UserModule,
    ConfigModule.forRoot({
      isGlobal: true, 
      envFilePath: '.env',
    }),
  ],
  controllers: [HolidayController],
  providers: [HolidayService, HolidayRepository, UserRepository],
  exports: [HolidayService],
})
export class HolidayModule {}
