import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityModule } from '../activity/activity.module';
import { AuthModule } from '../auth/auth.module';
import { FieldInputStereo70 } from '../field-geometry/field-input-stereo70.entity';
import { FieldController } from './field.controller';
import { FieldHistoryEntry } from './field-history.entity';
import { FieldService } from './field.service';
import { Field } from './field.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Field, FieldHistoryEntry, FieldInputStereo70]),
    ActivityModule,
    AuthModule,
  ],
  controllers: [FieldController],
  providers: [FieldService],
  exports: [FieldService, TypeOrmModule],
})
export class FieldModule {}
