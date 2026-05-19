import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { IsNull, Repository } from 'typeorm';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User } from './user.entity';
import { WorkerInvite } from './worker-invite.entity';

export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: User['role'];
  ownerId: string | null;
  placeLabel: string | null;
  placeLat: number | null;
  placeLng: number | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AuthResult = {
  token: string;
  user: PublicUser;
};

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly repo: Repository<User>,
    @InjectRepository(WorkerInvite)
    private readonly inviteRepo: Repository<WorkerInvite>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  toPublic(u: User): PublicUser {
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      ownerId: u.ownerId,
      placeLabel: u.placeLabel,
      placeLat: u.placeLat === null ? null : Number.parseFloat(u.placeLat),
      placeLng: u.placeLng === null ? null : Number.parseFloat(u.placeLng),
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    };
  }

  private signToken(u: User): string {
    return this.jwt.sign({ sub: u.id, email: u.email });
  }

  /** Internal — return the raw entity for callers that need `role`/`ownerId`. */
  async findEntityById(id: string): Promise<User> {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Nincs ilyen felhasználó.');
    }
    return u;
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const emailNorm = dto.email.trim().toLowerCase();
    const existing = await this.repo.findOne({ where: { email: emailNorm } });
    if (existing) {
      throw new ConflictException(
        'Ezzel az e-maillel már van regisztrált fiók.',
      );
    }

    // Look up any pending worker-invite addressed to this email.
    const invite = await this.inviteRepo.findOne({
      where: { email: emailNorm, usedAt: IsNull() },
      relations: { owner: true },
      order: { createdAt: 'ASC' },
    });

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const row = this.repo.create({
      email: emailNorm,
      passwordHash,
      name: dto.name.trim(),
      // If there is a pending invite, the invite's role and owner win
      // regardless of what the registrant picked — they accepted the slot.
      role: invite ? invite.role : dto.role,
      ownerId: invite ? invite.owner.id : null,
      placeLabel: dto.placeLabel?.trim() ?? null,
      placeLat: dto.placeLat === undefined ? null : String(dto.placeLat),
      placeLng: dto.placeLng === undefined ? null : String(dto.placeLng),
    });
    const saved = await this.repo.save(row);

    if (invite) {
      invite.usedAt = new Date();
      await this.inviteRepo.save(invite);
    }

    return { token: this.signToken(saved), user: this.toPublic(saved) };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const emailNorm = dto.email.trim().toLowerCase();
    const u = await this.repo.findOne({ where: { email: emailNorm } });
    if (!u) {
      throw new UnauthorizedException('Hibás e-mail vagy jelszó.');
    }
    const ok = await bcrypt.compare(dto.password, u.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Hibás e-mail vagy jelszó.');
    }
    return { token: this.signToken(u), user: this.toPublic(u) };
  }

  async findById(id: string): Promise<PublicUser> {
    const u = await this.findEntityById(id);
    return this.toPublic(u);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const u = await this.repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundException('Nincs ilyen felhasználó.');
    }
    if (dto.name !== undefined) {
      const t = dto.name.trim();
      if (!t) throw new BadRequestException('A név nem lehet üres.');
      u.name = t;
    }
    if (dto.role !== undefined) u.role = dto.role;
    if (dto.placeLabel !== undefined)
      u.placeLabel = dto.placeLabel === null ? null : dto.placeLabel.trim();
    if (dto.placeLat !== undefined)
      u.placeLat = dto.placeLat === null ? null : String(dto.placeLat);
    if (dto.placeLng !== undefined)
      u.placeLng = dto.placeLng === null ? null : String(dto.placeLng);
    if (dto.password !== undefined) {
      u.passwordHash = await bcrypt.hash(dto.password, 10);
    }
    await this.repo.save(u);
    return this.toPublic(u);
  }
}
