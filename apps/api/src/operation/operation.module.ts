import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityModule } from '../activity/activity.module';
import { AuthModule } from '../auth/auth.module';
import { User } from '../auth/user.entity';
import { Field } from '../field/field.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { OperationTypeModule } from '../operation-type/operation-type.module';
import { OperationController } from './operation.controller';
import { OperationService } from './operation.service';
import { Operation } from './operation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Operation, Field, User]),
    ActivityModule,
    AuthModule,
    NotificationsModule,
    OperationTypeModule,
  ],
  controllers: [OperationController],
  providers: [OperationService],
  exports: [OperationService],
})
export class OperationModule {}
