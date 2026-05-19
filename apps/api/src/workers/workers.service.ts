import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { User, UserRole } from '../auth/user.entity';
import { WorkerInvite } from '../auth/worker-invite.entity';
import { InviteWorkerDto } from './dto/invite-worker.dto';

export type WorkerSummary = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
};

export type WorkerInviteSummary = {
  id: string;
  email: string;
  role: UserRole;
  createdAt: Date;
};

function requireOwner(user: User): void {
  if (user.role !== 'owner') {
    throw new ForbiddenException(
      'Csak tulajdonosok kezelhetik a munkás-meghívókat.',
    );
  }
}

@Injectable()
export class WorkersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(WorkerInvite)
    private readonly inviteRepo: Repository<WorkerInvite>,
  ) {}

  async listWorkers(owner: User): Promise<WorkerSummary[]> {
    requireOwner(owner);
    const rows = await this.userRepo.find({
      where: { ownerId: owner.id },
      order: { createdAt: 'ASC' },
    });
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    }));
  }

  async detachWorker(
    owner: User,
    workerId: string,
  ): Promise<{ detached: true; id: string }> {
    requireOwner(owner);
    const w = await this.userRepo.findOne({ where: { id: workerId } });
    if (!w || w.ownerId !== owner.id) {
      throw new NotFoundException('Nincs ilyen munkás a saját csapatodban.');
    }
    w.ownerId = null;
    await this.userRepo.save(w);
    return { detached: true, id: workerId };
  }

  async listInvites(owner: User): Promise<WorkerInviteSummary[]> {
    requireOwner(owner);
    const rows = await this.inviteRepo.find({
      where: { owner: { id: owner.id }, usedAt: IsNull() },
      order: { createdAt: 'ASC' },
    });
    return rows.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      createdAt: i.createdAt,
    }));
  }

  async createInvite(
    owner: User,
    dto: InviteWorkerDto,
  ): Promise<WorkerInviteSummary> {
    requireOwner(owner);
    const email = dto.email.trim().toLowerCase();
    if (!email) throw new BadRequestException('Adj meg érvényes e-mailt.');

    // If a user with this email is already attached to this owner, reject.
    const existingUser = await this.userRepo.findOne({ where: { email } });
    if (existingUser && existingUser.ownerId === owner.id) {
      throw new ConflictException('Ez a felhasználó már a csapatodban van.');
    }

    const existingInvite = await this.inviteRepo.findOne({
      where: { owner: { id: owner.id }, email, usedAt: IsNull() },
    });
    if (existingInvite) {
      throw new ConflictException(
        'Erre az e-mailre már van függőben lévő meghívó.',
      );
    }

    const row = this.inviteRepo.create({
      owner,
      email,
      role: dto.role ?? 'worker',
    });
    const saved = await this.inviteRepo.save(row);
    return {
      id: saved.id,
      email: saved.email,
      role: saved.role,
      createdAt: saved.createdAt,
    };
  }

  async revokeInvite(
    owner: User,
    inviteId: string,
  ): Promise<{ revoked: true; id: string }> {
    requireOwner(owner);
    const invite = await this.inviteRepo.findOne({
      where: { id: inviteId },
      relations: { owner: true },
    });
    if (!invite || invite.owner.id !== owner.id) {
      throw new NotFoundException('Nincs ilyen meghívó.');
    }
    await this.inviteRepo.remove(invite);
    return { revoked: true, id: inviteId };
  }
}
