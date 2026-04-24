import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { TypeOrmModule } from '@nestjs/typeorm'
import { AppController } from './app.controller'
import { AppService } from './app.service'
import { FieldGeometryWgs84 } from './field-geometry/field-geometry-wgs84.entity'
import { FieldGeometryModule } from './field-geometry/field-geometry.module'
import { FieldInputStereo70 } from './field-geometry/field-input-stereo70.entity'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DATABASE_HOST', 'localhost'),
        port: parseInt(config.get<string>('DATABASE_PORT', '5432'), 10),
        username: config.get<string>('DATABASE_USER', 'fieldvision'),
        password: config.get<string>('DATABASE_PASSWORD', 'fieldvision'),
        database: config.get<string>('DATABASE_NAME', 'fieldvision'),
        entities: [FieldInputStereo70, FieldGeometryWgs84],
        synchronize: true,
      }),
    }),
    FieldGeometryModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
