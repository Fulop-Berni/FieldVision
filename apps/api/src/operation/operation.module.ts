import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityModule } from '../activity/activity.module';
import { Field } from '../field/field.entity';
import { OperationController } from './operation.controller';
import { OperationService } from './operation.service';
import { Operation } from './operation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Operation, Field]), ActivityModule],
  controllers: [OperationController],
  providers: [OperationService],
  exports: [OperationService],
})
export class OperationModule {}
