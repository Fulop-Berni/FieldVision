import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CropTypeController } from './crop-type.controller';
import { CropType } from './crop-type.entity';
import { CropTypeService } from './crop-type.service';

@Module({
  imports: [TypeOrmModule.forFeature([CropType]), AuthModule],
  controllers: [CropTypeController],
  providers: [CropTypeService],
  exports: [CropTypeService],
})
export class CropTypeModule {}
