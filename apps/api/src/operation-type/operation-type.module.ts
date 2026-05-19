import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { OperationTypeController } from './operation-type.controller';
import { OperationType } from './operation-type.entity';
import { OperationTypeService } from './operation-type.service';

@Module({
  imports: [TypeOrmModule.forFeature([OperationType]), AuthModule],
  controllers: [OperationTypeController],
  providers: [OperationTypeService],
  exports: [OperationTypeService],
})
export class OperationTypeModule {}
