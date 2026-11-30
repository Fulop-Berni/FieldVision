import * as bcrypt from 'bcryptjs';
import { IsNull, type Repository } from 'typeorm';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import { User } from '../entities/user.entity';
import { WorkerInvite } from '../entities/worker-invite.entity';
import { getDataSource } from '../db/data-source';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../http/errors';
import { signJwt } from '../http/auth';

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

class AuthService {
  private async userRepo(): Promise<Repository<User>> {
    const ds = await getDataSource();
    return ds.getRepository(User);
  }

  private async inviteRepo(): Promise<Repository<WorkerInvite>> {
    const ds = await getDataSource();
    return ds.getRepository(WorkerInvite);
  }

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
    return signJwt({ sub: u.id, email: u.email });
  }

  async findEntityById(id: string): Promise<User> {
    const repo = await this.userRepo();
    const u = await repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundError('Nincs ilyen felhasználó.');
    }
    return u;
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const repo = await this.userRepo();
    const invites = await this.inviteRepo();
    const emailNorm = dto.email.trim().toLowerCase();
    const existing = await repo.findOne({ where: { email: emailNorm } });
    if (existing) {
      throw new ConflictError('Ezzel az e-maillel már van regisztrált fiók.');
    }

    const invite = await invites.findOne({
      where: { email: emailNorm, usedAt: IsNull() },
      relations: { owner: true },
      order: { createdAt: 'ASC' },
    });

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const row = repo.create({
      email: emailNorm,
      passwordHash,
      name: dto.name.trim(),
      role: invite ? invite.role : dto.role,
      ownerId: invite ? invite.owner.id : null,
      placeLabel: dto.placeLabel?.trim() ?? null,
      placeLat: dto.placeLat === undefined ? null : String(dto.placeLat),
      placeLng: dto.placeLng === undefined ? null : String(dto.placeLng),
    });
    const saved = await repo.save(row);

    if (invite) {
      invite.usedAt = new Date();
      await invites.save(invite);
    }

    return { token: this.signToken(saved), user: this.toPublic(saved) };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const repo = await this.userRepo();
    const emailNorm = dto.email.trim().toLowerCase();
    const u = await repo.findOne({ where: { email: emailNorm } });
    if (!u) {
      throw new UnauthorizedError('Hibás e-mail vagy jelszó.');
    }
    const ok = await bcrypt.compare(dto.password, u.passwordHash);
    if (!ok) {
      throw new UnauthorizedError('Hibás e-mail vagy jelszó.');
    }
    return { token: this.signToken(u), user: this.toPublic(u) };
  }

  async findById(id: string): Promise<PublicUser> {
    const u = await this.findEntityById(id);
    return this.toPublic(u);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const repo = await this.userRepo();
    const u = await repo.findOne({ where: { id } });
    if (!u) {
      throw new NotFoundError('Nincs ilyen felhasználó.');
    }
    if (dto.name !== undefined) {
      const t = dto.name.trim();
      if (!t) throw new BadRequestError('A név nem lehet üres.');
      u.name = t;
    }
    if (dto.placeLabel !== undefined)
      u.placeLabel = dto.placeLabel === null ? null : dto.placeLabel.trim();
    if (dto.placeLat !== undefined)
      u.placeLat = dto.placeLat === null ? null : String(dto.placeLat);
    if (dto.placeLng !== undefined)
      u.placeLng = dto.placeLng === null ? null : String(dto.placeLng);
    if (dto.password !== undefined) {
      u.passwordHash = await bcrypt.hash(dto.password, 10);
    }
    await repo.save(u);
    return this.toPublic(u);
  }
}

export const authService = new AuthService();