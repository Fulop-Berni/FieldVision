import { IsNull } from 'typeorm';
import { User, type UserRole } from '../entities/user.entity';
import { WorkerInvite } from '../entities/worker-invite.entity';
import { InviteWorkerDto } from '../dto/invite-worker.dto';
import { getDataSource } from '../db/data-source';
import {
  BadRequestError,
  NotFoundError,
  ConflictError,
  ForbiddenError,
} from '../http/errors';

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
    throw new ForbiddenError(
      'Csak tulajdonosok kezelhetik a munkás-meghívókat.',
    );
  }
}

class WorkersService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      userRepo: ds.getRepository(User),
      inviteRepo: ds.getRepository(WorkerInvite),
    };
  }

    async listWorkers(owner: User): Promise<WorkerSummary[]> {
    requireOwner(owner);
    const rows = await (await this._repos()).userRepo.find({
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
    const w = await (await this._repos()).userRepo.findOne({ where: { id: workerId } });
    if (!w || w.ownerId !== owner.id) {
      throw new NotFoundError('Nincs ilyen munkás a saját csapatodban.');
    }
    w.ownerId = null;
    await (await this._repos()).userRepo.save(w);
    return { detached: true, id: workerId };
  }

  async listInvites(owner: User): Promise<WorkerInviteSummary[]> {
    requireOwner(owner);
    const rows = await (await this._repos()).inviteRepo.find({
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
    if (!email) throw new BadRequestError('Adj meg érvényes e-mailt.');

    // If a user with this email is already attached to this owner, reject.
    const existingUser = await (await this._repos()).userRepo.findOne({ where: { email } });
    if (existingUser && existingUser.ownerId === owner.id) {
      throw new ConflictError('Ez a felhasználó már a csapatodban van.');
    }

    const existingInvite = await (await this._repos()).inviteRepo.findOne({
      where: { owner: { id: owner.id }, email, usedAt: IsNull() },
    });
    if (existingInvite) {
      throw new ConflictError(
        'Erre az e-mailre már van függőben lévő meghívó.',
      );
    }

    const row = (await this._repos()).inviteRepo.create({
      owner,
      email,
      role: dto.role ?? 'worker',
    });
    const saved = await (await this._repos()).inviteRepo.save(row);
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
    const invite = await (await this._repos()).inviteRepo.findOne({
      where: { id: inviteId },
      relations: { owner: true },
    });
    if (!invite || invite.owner.id !== owner.id) {
      throw new NotFoundError('Nincs ilyen meghívó.');
    }
    await (await this._repos()).inviteRepo.remove(invite);
    return { revoked: true, id: inviteId };
  }
}

export const workersService = new WorkersService();
