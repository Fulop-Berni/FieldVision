import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Activity } from './activity.entity';
import { CreateActivityDto } from './dto/create-activity.dto';

@Injectable()
export class ActivityService {
  constructor(
    @InjectRepository(Activity)
    private readonly repo: Repository<Activity>,
  ) {}

  list(limit = 5): Promise<Activity[]> {
    const take = Math.max(1, Math.min(limit, 100));
    return this.repo.find({ order: { happenedAt: 'DESC' }, take });
  }

  async create(dto: CreateActivityDto): Promise<Activity> {
    const row = this.repo.create({
      title: dto.title,
      text: dto.text,
      kind: dto.kind ?? null,
      happenedAt: dto.happenedAt ? new Date(dto.happenedAt) : new Date(),
    });
    return this.repo.save(row);
  }

  async log(title: string, text: string, kind?: string): Promise<void> {
    try {
      await this.repo.save(
        this.repo.create({
          title,
          text,
          kind: kind ?? null,
          happenedAt: new Date(),
        }),
      );
    } catch {
      // Activity log is best-effort; don't fail the parent operation if logging fails.
    }
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen aktivitás: ${id}`);
    }
    await this.repo.remove(row);
    return { deleted: true, id };
  }
}
