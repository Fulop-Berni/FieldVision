import { promises as fsp } from 'fs';
import { join } from 'path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { ActivityService } from '../activity/activity.service';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../auth/user.entity';
import { Field } from '../field/field.entity';
import { CreateEquipmentDto } from './dto/create-equipment.dto';
import { LogUtilizationDto } from './dto/log-utilization.dto';
import { UpdateEquipmentDto } from './dto/update-equipment.dto';
import { EquipmentUtilization } from './equipment-utilization.entity';
import { Equipment, EquipmentStatus } from './equipment.entity';

const STATUS_LABELS: Record<EquipmentStatus, string> = {
  available: 'Szabad',
  in_use: 'Használatban',
  maintenance: 'Karbantartás',
};

const VALID_STATUSES: ReadonlyArray<EquipmentStatus> = [
  'available',
  'in_use',
  'maintenance',
];

const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export type EquipmentSummary = {
  id: string;
  name: string;
  status: EquipmentStatus;
  statusLabel: string;
  specs: string | null;
  assigned: { id: string; name: string } | null;
  alert: string | null;
  imageUrl: string | null;
  valueEur: number | null;
  createdAt: Date;
};

export type FleetStats = {
  totalValue: number | null;
  alerts: number;
  alertSample: string | null;
  count: number;
  byStatus: Record<EquipmentStatus | 'all', number>;
};

export type UtilizationRow = {
  equipmentId: string;
  name: string;
  hours: number;
};

@Injectable()
export class EquipmentService {
  constructor(
    @InjectRepository(Equipment)
    private readonly repo: Repository<Equipment>,
    @InjectRepository(EquipmentUtilization)
    private readonly utilRepo: Repository<EquipmentUtilization>,
    @InjectRepository(Field)
    private readonly fieldRepo: Repository<Field>,
    private readonly activity: ActivityService,
  ) {}

  private toSummary(row: Equipment): EquipmentSummary {
    return {
      id: row.id,
      name: row.name,
      status: row.status,
      statusLabel: row.statusLabel,
      specs: row.specs,
      assigned: row.assignedField
        ? { id: row.assignedField.id, name: row.assignedField.name }
        : null,
      alert: row.alert,
      imageUrl: row.imageUrl,
      valueEur:
        row.valueEur === null ? null : Number.parseFloat(row.valueEur) || 0,
      createdAt: row.createdAt,
    };
  }

  private scopedWhere(user: User, extra: Record<string, unknown> = {}) {
    const scope = effectiveOwnerId(user);
    return [
      { ...extra, ownerId: scope },
      { ...extra, ownerId: IsNull() },
    ];
  }

  async list(user: User, status?: string): Promise<EquipmentSummary[]> {
    const baseWhere =
      status && this.isValidStatus(status) ? { status } : {};
    const rows = await this.repo.find({
      where: this.scopedWhere(user, baseWhere),
      order: { createdAt: 'DESC' },
      relations: { assignedField: true },
    });
    return rows.map((r) => this.toSummary(r));
  }

  async getOne(user: User, id: string): Promise<EquipmentSummary> {
    const row = await this.repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen gép: ${id}`);
    }
    return this.toSummary(row);
  }

  private isValidStatus(s: string): s is EquipmentStatus {
    return (VALID_STATUSES as ReadonlyArray<string>).includes(s);
  }

  private async resolveAssigned(
    id: string | null | undefined,
  ): Promise<Field | null> {
    if (!id) return null;
    const f = await this.fieldRepo.findOne({ where: { id } });
    if (!f) {
      throw new BadRequestException(`Nincs ilyen terület: ${id}`);
    }
    return f;
  }

  async create(user: User, dto: CreateEquipmentDto): Promise<EquipmentSummary> {
    const status: EquipmentStatus = dto.status ?? 'available';
    const assignedField = await this.resolveAssigned(dto.assignedFieldId);
    const row = this.repo.create({
      name: dto.name.trim(),
      status,
      statusLabel: dto.statusLabel?.trim() || STATUS_LABELS[status],
      specs: dto.specs?.trim() ?? null,
      assignedField,
      alert: dto.alert?.trim() ?? null,
      imageUrl: dto.imageUrl?.trim() ?? null,
      valueEur: dto.valueEur === undefined ? null : String(dto.valueEur),
      ownerId: effectiveOwnerId(user),
    });
    const saved = await this.repo.save(row);
    await this.activity.log(
      'Új gép',
      `${saved.name} hozzáadva a flottához`,
      'equipment',
    );
    return this.getOne(user, saved.id);
  }

  async update(
    user: User,
    id: string,
    dto: UpdateEquipmentDto,
  ): Promise<EquipmentSummary> {
    const row = await this.repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen gép: ${id}`);
    }
    if (dto.name !== undefined) row.name = dto.name.trim();
    if (dto.status !== undefined) {
      row.status = dto.status;
      if (dto.statusLabel === undefined) {
        row.statusLabel = STATUS_LABELS[dto.status];
      }
    }
    if (dto.statusLabel !== undefined) row.statusLabel = dto.statusLabel.trim();
    if (dto.specs !== undefined) row.specs = dto.specs?.trim() ?? null;
    if (dto.alert !== undefined) row.alert = dto.alert?.trim() ?? null;
    if (dto.imageUrl !== undefined) row.imageUrl = dto.imageUrl?.trim() ?? null;
    if (dto.valueEur !== undefined)
      row.valueEur = dto.valueEur === null ? null : String(dto.valueEur);
    if (dto.assignedFieldId !== undefined) {
      row.assignedField = await this.resolveAssigned(dto.assignedFieldId);
    }
    await this.repo.save(row);
    return this.getOne(user, id);
  }

  async attachImage(
    user: User,
    id: string,
    file: Express.Multer.File,
  ): Promise<EquipmentSummary> {
    const row = await this.repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen gép: ${id}`);
    }
    const ext = EXT_BY_MIME[file.mimetype];
    if (!ext) {
      throw new BadRequestException('Csak kép: JPEG, PNG, WebP vagy GIF.');
    }
    const uploadsDir = join(process.cwd(), 'uploads', 'equipment');
    await fsp.mkdir(uploadsDir, { recursive: true });
    const filename = `${id}-${Date.now()}.${ext}`;
    await fsp.writeFile(join(uploadsDir, filename), file.buffer);

    const previous = row.imageUrl;
    row.imageUrl = `/uploads/equipment/${filename}`;
    await this.repo.save(row);

    if (previous && previous.startsWith('/uploads/equipment/')) {
      const oldName = previous.slice('/uploads/equipment/'.length);
      if (oldName && oldName !== filename) {
        await fsp.unlink(join(uploadsDir, oldName)).catch(() => undefined);
      }
    }
    return this.getOne(user, id);
  }

  async detachImage(user: User, id: string): Promise<EquipmentSummary> {
    const row = await this.repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen gép: ${id}`);
    }
    const previous = row.imageUrl;
    row.imageUrl = null;
    await this.repo.save(row);
    if (previous && previous.startsWith('/uploads/equipment/')) {
      const oldName = previous.slice('/uploads/equipment/'.length);
      if (oldName) {
        await fsp
          .unlink(join(process.cwd(), 'uploads', 'equipment', oldName))
          .catch(() => undefined);
      }
    }
    return this.getOne(user, id);
  }

  async remove(
    user: User,
    id: string,
  ): Promise<{ deleted: true; id: string }> {
    const row = await this.repo.findOne({
      where: this.scopedWhere(user, { id }),
    });
    if (!row) {
      throw new NotFoundException(`Nincs ilyen gép: ${id}`);
    }
    await this.repo.remove(row);
    await this.activity.log(
      'Gép törölve',
      `${row.name} eltávolítva a flottából`,
      'equipment',
    );
    return { deleted: true, id };
  }

  async stats(user: User): Promise<FleetStats> {
    const rows = await this.repo.find({
      where: this.scopedWhere(user),
    });
    const byStatus: Record<EquipmentStatus | 'all', number> = {
      all: rows.length,
      available: 0,
      in_use: 0,
      maintenance: 0,
    };
    let totalValue: number | null = null;
    let valueAny = false;
    let alerts = 0;
    let alertSample: string | null = null;
    for (const r of rows) {
      byStatus[r.status]++;
      if (r.valueEur !== null) {
        const v = Number.parseFloat(r.valueEur);
        if (Number.isFinite(v)) {
          totalValue = (totalValue ?? 0) + v;
          valueAny = true;
        }
      }
      if (r.alert) {
        alerts++;
        if (!alertSample) alertSample = `${r.name} — ${r.alert}`;
      }
    }
    return {
      totalValue: valueAny ? totalValue : null,
      alerts,
      alertSample,
      count: rows.length,
      byStatus,
    };
  }

  async utilization(user: User, days = 7): Promise<UtilizationRow[]> {
    const span = Math.max(1, Math.min(days, 60));
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (span - 1));
    const sinceIso = since.toISOString().slice(0, 10);

    const equipments = await this.repo.find({
      where: this.scopedWhere(user),
      order: { createdAt: 'DESC' },
    });
    if (equipments.length === 0) return [];

    const ids = equipments.map((e) => e.id);
    const utils = await this.utilRepo.find({
      where: { equipment: { id: In(ids) } },
      relations: { equipment: true },
    });
    const sums = new Map<string, number>();
    for (const u of utils) {
      if (u.day < sinceIso) continue;
      const cur = sums.get(u.equipment.id) ?? 0;
      sums.set(u.equipment.id, cur + (Number.parseFloat(u.hours) || 0));
    }
    return equipments.map((e) => ({
      equipmentId: e.id,
      name: e.name,
      hours: Math.round((sums.get(e.id) ?? 0) * 10) / 10,
    }));
  }

  async logUtilization(
    user: User,
    equipmentId: string,
    dto: LogUtilizationDto,
  ): Promise<EquipmentUtilization> {
    const eq = await this.repo.findOne({
      where: this.scopedWhere(user, { id: equipmentId }),
    });
    if (!eq) {
      throw new NotFoundException(`Nincs ilyen gép: ${equipmentId}`);
    }
    const day = dto.day.slice(0, 10);
    const existing = await this.utilRepo.findOne({
      where: { equipment: { id: equipmentId }, day },
      relations: { equipment: true },
    });
    if (existing) {
      existing.hours = String(dto.hours);
      return this.utilRepo.save(existing);
    }
    const row = this.utilRepo.create({
      equipment: eq,
      day,
      hours: String(dto.hours),
    });
    return this.utilRepo.save(row);
  }

  countAll(user: User): Promise<number> {
    return this.repo.count({
      where: this.scopedWhere(user),
    });
  }
}
