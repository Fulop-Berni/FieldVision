import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { ActivityService } from '../activity/activity.service';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../auth/user.entity';
import { Field } from '../field/field.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { OperationTypeService } from '../operation-type/operation-type.service';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { Operation } from './operation.entity';

export type OperationSummary = {
  id: string;
  title: string;
  type: string;
  typeLabel: string;
  fieldId: string | null;
  fieldName: string | null;
  crop: string | null;
  startAt: Date;
  endAt: Date;
  machineryIds: string[];
  machinery: string | null;
  statusNote: string | null;
  priority: 'low' | 'med' | 'high' | null;
  assigneeId: string | null;
  assigneeName: string | null;
};

export type OperationFilter = {
  key: string;
  label: string;
  color: string;
  count: number;
};

@Injectable()
export class OperationService {
  constructor(
    @InjectRepository(Operation)
    private readonly repo: Repository<Operation>,
    @InjectRepository(Field)
    private readonly fieldRepo: Repository<Field>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationsService,
    private readonly operationTypes: OperationTypeService,
  ) {}

  private toSummary(row: Operation): OperationSummary {
    return {
      id: row.id,
      title: row.title,
      type: row.type,
      typeLabel: row.typeLabel,
      fieldId: row.field?.id ?? null,
      fieldName: row.field?.name ?? null,
      crop: row.crop,
      startAt: row.startAt,
      endAt: row.endAt,
      machineryIds: row.machineryIds ?? [],
      machinery: row.machinery,
      statusNote: row.statusNote,
      priority: row.priority,
      assigneeId: row.assignee?.id ?? row.assigneeId ?? null,
      assigneeName: row.assignee?.name ?? null,
    };
  }

  private parseRange(
    from?: string,
    to?: string,
  ): { from: Date; to: Date } | null {
    if (!from && !to) return null;
    const f = from ? new Date(from) : null;
    const t = to ? new Date(to) : null;
    if ((f && Number.isNaN(f.getTime())) || (t && Number.isNaN(t.getTime()))) {
      throw new BadRequestException('Érvénytelen időpont (from/to ISO 8601).');
    }
    return {
      from: f ?? new Date('1970-01-01T00:00:00Z'),
      to: t ?? new Date('2999-12-31T23:59:59Z'),
    };
  }

  /**
   * Tenant scope predicate. Workers see only the operations assigned to them;
   * owners see everything tenant-scoped (legacy NULL ownerId rows visible too).
   */
  private scopeQb(user: User) {
    const scope = effectiveOwnerId(user);
    const qb = this.repo
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.field', 'field')
      .leftJoinAndSelect('o.assignee', 'assignee')
      .orderBy('o.start_at', 'ASC');
    if (user.role === 'worker') {
      qb.where('o.assignee_id = :uid', { uid: user.id });
    } else {
      qb.where(
        new Brackets((b) => {
          b.where('o.owner_id = :scope', { scope }).orWhere(
            'o.owner_id IS NULL',
          );
        }),
      );
    }
    return qb;
  }

  async list(
    user: User,
    args: { from?: string; to?: string; type?: string; fieldId?: string },
  ): Promise<OperationSummary[]> {
    const range = this.parseRange(args.from, args.to);
    const qb = this.scopeQb(user);
    if (range) {
      qb.andWhere('o.start_at <= :to AND o.end_at >= :from', {
        from: range.from,
        to: range.to,
      });
    }
    if (args.type) {
      qb.andWhere('o.type = :type', { type: args.type });
    }
    if (args.fieldId) {
      qb.andWhere('field.id = :fid', { fid: args.fieldId });
    }
    const rows = await qb.getMany();
    return rows.map((r) => this.toSummary(r));
  }

  async upcoming(user: User, limit = 3): Promise<OperationSummary[]> {
    const take = Math.max(1, Math.min(limit, 20));
    const qb = this.scopeQb(user)
      .andWhere('o.start_at >= :now', { now: new Date() })
      .limit(take);
    const rows = await qb.getMany();
    return rows.map((r) => this.toSummary(r));
  }

  async filters(
    user: User,
    args: { from?: string; to?: string },
  ): Promise<OperationFilter[]> {
    const range = this.parseRange(args.from, args.to);
    const scope = effectiveOwnerId(user);
    const qb = this.repo
      .createQueryBuilder('o')
      .select('o.type', 'type')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('o.type');
    if (user.role === 'worker') {
      qb.where('o.assignee_id = :uid', { uid: user.id });
    } else {
      qb.where(
        new Brackets((b) => {
          b.where('o.owner_id = :scope', { scope }).orWhere(
            'o.owner_id IS NULL',
          );
        }),
      );
    }
    if (range) {
      qb.andWhere('o.start_at <= :to AND o.end_at >= :from', {
        from: range.from,
        to: range.to,
      });
    }
    const rows = await qb.getRawMany<{ type: string; count: number }>();
    const counts = new Map<string, number>();
    for (const r of rows) counts.set(r.type, Number(r.count));
    const types = await this.operationTypes.list(user);
    const fallbackColor = '#718096';
    return types.map((t) => ({
      key: t.key,
      label: t.label,
      color: t.color ?? fallbackColor,
      count: counts.get(t.key) ?? 0,
    }));
  }

  private async resolveField(id?: string | null): Promise<Field | null> {
    if (!id) return null;
    const f = await this.fieldRepo.findOne({ where: { id } });
    if (!f) {
      throw new BadRequestException(`Nincs ilyen terület: ${id}`);
    }
    return f;
  }

  private async resolveAssignee(
    user: User,
    assigneeId: string | undefined | null,
  ): Promise<User | null> {
    if (!assigneeId) return null;
    const candidate = await this.userRepo.findOne({
      where: { id: assigneeId },
    });
    if (!candidate) {
      throw new BadRequestException('Nincs ilyen munkás.');
    }
    const scope = effectiveOwnerId(user);
    const candidateScope = effectiveOwnerId(candidate);
    if (candidateScope !== scope) {
      throw new ForbiddenException(
        'A megadott munkás nem a saját csapatodban van.',
      );
    }
    return candidate;
  }

  async create(user: User, dto: CreateOperationDto): Promise<OperationSummary> {
    if (user.role === 'worker') {
      throw new ForbiddenException('Munkás nem hozhat létre műveletet.');
    }
    const start = new Date(dto.startAt);
    const end = new Date(dto.endAt);
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException(
        'A vége nem lehet korábban, mint a kezdés.',
      );
    }
    const field = await this.resolveField(dto.fieldId);
    const assignee = await this.resolveAssignee(user, dto.assigneeId);
    const resolvedLabel = await this.operationTypes.resolveLabel(
      user,
      dto.type,
    );
    if (!resolvedLabel) {
      throw new BadRequestException(`Ismeretlen művelet típus: ${dto.type}`);
    }

    const row = this.repo.create({
      title: dto.title.trim(),
      type: dto.type,
      typeLabel: dto.typeLabel?.trim() || resolvedLabel,
      field,
      crop: dto.crop?.trim() ?? null,
      startAt: start,
      endAt: end,
      machineryIds: dto.machineryIds ?? [],
      machinery: dto.machinery?.trim() ?? null,
      statusNote: dto.statusNote?.trim() ?? null,
      priority: dto.priority ?? null,
      assignee,
      assigneeId: assignee?.id ?? null,
      assignedBy: assignee ? user : null,
      assignedById: assignee ? user.id : null,
      ownerId: effectiveOwnerId(user),
    });
    const saved = await this.repo.save(row);
    await this.activity.log(
      'Új művelet',
      `${saved.typeLabel}${field ? ` — ${field.name}` : ''}${assignee ? ` · kiosztva: ${assignee.name}` : ''}`,
      'operation',
    );
    if (assignee) {
      await this.notifications.create({
        recipientId: assignee.id,
        title: `Új feladat: ${saved.typeLabel}`,
        text: `${user.name} kiosztotta neked: ${saved.title}${field ? ` (terület: ${field.name})` : ''}.`,
        kind: 'assignment',
        relatedOperationId: saved.id,
      });
    }
    return this.getOne(user, saved.id);
  }

  async getOne(user: User, id: string): Promise<OperationSummary> {
    const row = await this.scopeQb(user)
      .andWhere('o.id = :id', { id })
      .getOne();
    if (!row) {
      throw new NotFoundException(`Nincs ilyen művelet: ${id}`);
    }
    return this.toSummary(row);
  }

  async update(
    user: User,
    id: string,
    dto: UpdateOperationDto,
  ): Promise<OperationSummary> {
    const row = await this.scopeQb(user)
      .andWhere('o.id = :id', { id })
      .getOne();
    if (!row) {
      throw new NotFoundException(`Nincs ilyen művelet: ${id}`);
    }
    // Workers may only update the status/note of their assignment.
    const isWorker = user.role === 'worker';
    if (isWorker) {
      const allowed = ['statusNote'];
      const changedKeys = Object.keys(dto);
      const disallowed = changedKeys.filter((k) => !allowed.includes(k));
      if (disallowed.length > 0) {
        throw new ForbiddenException(
          'Munkás csak a státusz megjegyzést frissítheti.',
        );
      }
    }

    if (dto.title !== undefined) row.title = dto.title.trim();
    if (dto.type !== undefined) {
      const resolvedLabel = await this.operationTypes.resolveLabel(
        user,
        dto.type,
      );
      if (!resolvedLabel) {
        throw new BadRequestException(`Ismeretlen művelet típus: ${dto.type}`);
      }
      row.type = dto.type;
      if (dto.typeLabel === undefined) row.typeLabel = resolvedLabel;
    }
    if (dto.typeLabel !== undefined) row.typeLabel = dto.typeLabel.trim();
    if (dto.fieldId !== undefined) {
      row.field = await this.resolveField(dto.fieldId);
    }
    if (dto.crop !== undefined) row.crop = dto.crop?.trim() ?? null;
    if (dto.startAt !== undefined) row.startAt = new Date(dto.startAt);
    if (dto.endAt !== undefined) row.endAt = new Date(dto.endAt);
    if (row.endAt.getTime() < row.startAt.getTime()) {
      throw new BadRequestException(
        'A vége nem lehet korábban, mint a kezdés.',
      );
    }
    if (dto.machineryIds !== undefined) row.machineryIds = dto.machineryIds;
    if (dto.machinery !== undefined)
      row.machinery = dto.machinery?.trim() ?? null;
    if (dto.statusNote !== undefined)
      row.statusNote = dto.statusNote?.trim() ?? null;
    if (dto.priority !== undefined) row.priority = dto.priority ?? null;
    if (dto.assigneeId !== undefined) {
      const previousAssigneeId = row.assigneeId;
      const nextAssignee = await this.resolveAssignee(user, dto.assigneeId);
      row.assignee = nextAssignee;
      row.assigneeId = nextAssignee?.id ?? null;
      row.assignedBy = nextAssignee ? user : row.assignedBy;
      row.assignedById = nextAssignee ? user.id : row.assignedById;
      if (nextAssignee && previousAssigneeId !== nextAssignee.id) {
        await this.notifications.create({
          recipientId: nextAssignee.id,
          title: `Új feladat: ${row.typeLabel}`,
          text: `${user.name} kiosztotta neked: ${row.title}.`,
          kind: 'assignment',
          relatedOperationId: row.id,
        });
      }
    }
    await this.repo.save(row);
    return this.getOne(user, id);
  }

  async remove(user: User, id: string): Promise<{ deleted: true; id: string }> {
    if (user.role === 'worker') {
      throw new ForbiddenException('Munkás nem törölhet műveletet.');
    }
    const row = await this.scopeQb(user)
      .andWhere('o.id = :id', { id })
      .getOne();
    if (!row) {
      throw new NotFoundException(`Nincs ilyen művelet: ${id}`);
    }
    await this.repo.remove(row);
    return { deleted: true, id };
  }

  async countActive(user: User): Promise<number> {
    const qb = this.scopeQb(user).andWhere('o.end_at >= :now', {
      now: new Date(),
    });
    return qb.getCount();
  }
}
