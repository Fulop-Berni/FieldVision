import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt.guard';
import { User } from './user.entity';
import { WorkerInvite } from './worker-invite.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, WorkerInvite]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const expiresIn =
          config.get<string>('AUTH_JWT_EXPIRES_IN') ?? '7d';
        // Cast through unknown because @types/jsonwebtoken declares a narrow
        // StringValue literal type for expiresIn that plain `string` won't satisfy.
        return {
          secret: config.get<string>('AUTH_JWT_SECRET') ?? 'fieldvision-dev',
          signOptions: { expiresIn } as unknown as Record<string, unknown>,
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard],
  exports: [AuthService, JwtAuthGuard, JwtModule, TypeOrmModule],
})
export class AuthModule {}
