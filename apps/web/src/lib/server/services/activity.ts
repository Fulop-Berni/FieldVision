import { IsNull, Repository } from 'typeorm';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../entities/user.entity';
import { Activity } from '../entities/activity.entity';
import { CreateActivityDto } from '../dto/create-activity.dto';

import { getDataSource } from '../db/data-source';
import { NotFoundError, ForbiddenError } from '../http/errors';

class ActivityService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      repo: ds.getRepository(Activity),
    };
  }

  async list(user: User, limit = 5): Promise<Activity[]> {
    const take = Math.max(1, Math.min(limit, 100));
    const scope = effectiveOwnerId(user);
    return (await this._repos()).repo.find({
      where: [{ ownerId: scope }, { ownerId: IsNull() }],
      order: { happenedAt: 'DESC' },
      take,
    });
  }

  async create(user: User, dto: CreateActivityDto): Promise<Activity> {
    if (user.role === 'worker') {
      throw new ForbiddenError('Munkás nem hozhat létre aktivitást.');
    }
    const row = (await this._repos()).repo.create({
      title: dto.title,
      text: dto.text,
      kind: dto.kind ?? null,
      happenedAt: dto.happenedAt ? new Date(dto.happenedAt) : new Date(),
      ownerId: effectiveOwnerId(user),
    });
    return (await this._repos()).repo.save(row);
  }

  async log(
    title: string,
    text: string,
    kind?: string,
    ownerId?: string | null,
  ): Promise<void> {
    try {
      await (await this._repos()).repo.save(
        (await this._repos()).repo.create({
          title,
          text,
          kind: kind ?? null,
          happenedAt: new Date(),
          ownerId: ownerId ?? null,
        }),
      );
    } catch {
      // Activity log is best-effort; don't fail the parent operation if logging fails.
    }
  }

  async remove(user: User, id: string): Promise<{ deleted: true; id: string }> {
    if (user.role === 'worker') {
      throw new ForbiddenError('Munkás nem törölhet aktivitást.');
    }
    const scope = effectiveOwnerId(user);
    const row = await (await this._repos()).repo.findOne({ where: { id } });
    if (
      !row ||
      (row.ownerId !== null && row.ownerId !== scope)
    ) {
      throw new NotFoundError(`Nincs ilyen aktivitás: ${id}`);
    }
    await (await this._repos()).repo.remove(row);
    return { deleted: true, id };
  }
}

export const activityService = new ActivityService();
