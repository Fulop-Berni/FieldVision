import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, MoreThanOrEqual, Repository } from 'typeorm';
import { ActivityService } from '../activity/activity.service';
import { Field } from '../field/field.entity';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { Operation, OperationType } from './operation.entity';

const TYPE_LABELS: Record<OperationType, string> = {
  sowing: 'Vetés',
  fertilizing: 'Trágyázás',
  irrigation: 'Öntözés',
  harvesting: 'Aratás',
  pesticide: 'Növényvédő',
};

const TYPE_COLORS: Record<OperationType, string> = {
  sowing: '#3182ce',
  fertilizing: '#38a169',
  irrigation: '#319795',
  harvesting: '#805ad5',
  pesticide: '#dd6b20',
};

const TYPES: ReadonlyArray<OperationType> = [
  'sowing',
  'fertilizing',
  'irrigation',
  'harvesting',
  'pesticide',
];

export type OperationSummary = {
  id: string;
  title: string;
  type: OperationType;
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
};

export type OperationFilter = {
  key: OperationType;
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
    private readonly activity: ActivityService,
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

  async list(args: {
    from?: string;
    to?: string;
    type?: string;
    fieldId?: string;
  }): Promise<OperationSummary[]> {
    const range = this.parseRange(args.from, args.to);
    const where: Record<string, unknown> = {};
    if (range) {
      where.startAt = LessThanOrEqual(range.to);
      where.endAt = MoreThanOrEqual(range.from);
    }
    if (args.type && (TYPES as ReadonlyArray<string>).includes(args.type)) {
      where.type = args.type;
    }
    if (args.fieldId) {
      where.field = { id: args.fieldId };
    }
    const rows = await this.repo.find({
      where,
      order: { startAt: 'ASC' },
      relations: { field: true },
    });
    return rows.map((r) => this.toSummary(r));
  }

  async upcoming(limit = 3): Promise<OperationSummary[]> {
    const take = Math.max(1, Math.min(limit, 20));
    const rows = await this.repo.find({
      where: { startAt: MoreThanOrEqual(new Date()) },
      order: { startAt: 'ASC' },
      take,
      relations: { field: true },
    });
    return rows.map((r) => this.toSummary(r));
  }

  async filters(args: {
    from?: string;
    to?: string;
  }): Promise<OperationFilter[]> {
    const range = this.parseRange(args.from, args.to);
    const qb = this.repo
      .createQueryBuilder('o')
      .select('o.type', 'type')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('o.type');
    if (range) {
      qb.where('o.start_at <= :to AND o.end_at >= :from', {
        from: range.from,
        to: range.to,
      });
    }
    const rows = await qb.getRawMany<{ type: OperationType; count: number }>();
    const counts = new Map<OperationType, number>();
    for (const r of rows) counts.set(r.type, Number(r.count));
    return TYPES.map((t) => ({
      key: t,
      label: TYPE_LABELS[t],
      color: TYPE_COLORS[t],
      count: counts.get(t) ?? 0,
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

  async create(dto: CreateOperationDto): Promise<OperationSummary> {
    const start = new Date(dto.startAt);
    const end = new Date(dto.endAt);
    if (end.getTime() < start.getTime()) {
      throw new BadRequestException(
        'A vége nem lehet korábban, mint a kezdés.',
      );
    }
    const field = await this.resolveField(dto.fieldId);
    const row = this.repo.create({
      title: dto.title.trim(),
      type: dto.type,
      typeLabel: dto.typeLabel?.trim() || TYPE_LABELS[dto.type],
      field,
      crop: dto.crop?.trim() ?? null,
      startAt: start,
      endAt: end,
      machineryIds: dto.machineryIds ?? [],
      machinery: dto.machinery?.trim() ?? null,
      statusNote: dto.statusNote?.trim() ?? null,
      priority: dto.priority ?? null,
    });
    const saved = await this.repo.save(row);
    await this.activity.log(
      'Új művelet',
      `${saved.typeLabel}${field ? ` — ${field.name}` : ''}`,
      'operation',
    );
    return this.getOne(saved.id);
  }

  async getOne(id: string): Promise<OperationSummary> {
    const row = await this.repo.findOne({
      where: { id },
      relations: { field: true },
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen művelet: ${id}`);
    }
    return this.toSummary(row);
  }

  async update(id: string, dto: UpdateOperationDto): Promise<OperationSummary> {
    const row = await this.repo.findOne({
      where: { id },
      relations: { field: true },
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen művelet: ${id}`);
    }
    if (dto.title !== undefined) row.title = dto.title.trim();
    if (dto.type !== undefined) {
      row.type = dto.type;
      if (dto.typeLabel === undefined) row.typeLabel = TYPE_LABELS[dto.type];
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
    await this.repo.save(row);
    return this.getOne(id);
  }

  async remove(id: string): Promise<{ deleted: true; id: string }> {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen művelet: ${id}`);
    }
    await this.repo.remove(row);
    return { deleted: true, id };
  }

  async countActive(): Promise<number> {
    const now = new Date();
    return this.repo.count({
      where: { endAt: MoreThanOrEqual(now) },
    });
  }
}
