import { promises as fsp } from 'fs';
import { join } from 'path';
import { In, IsNull, Repository } from 'typeorm';
import { activityService } from './activity';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../entities/user.entity';
import { Field } from '../entities/field.entity';
import { CreateEquipmentDto } from '../dto/create-equipment.dto';
import { LogUtilizationDto } from '../dto/log-utilization.dto';
import { UpdateEquipmentDto } from '../dto/update-equipment.dto';
import { EquipmentUtilization } from '../entities/equipment-utilization.entity';
import { Equipment, type EquipmentStatus } from '../entities/equipment.entity';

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

import { getDataSource } from '../db/data-source';
import { BadRequestError, NotFoundError } from '../http/errors';

class EquipmentService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      repo: ds.getRepository(Equipment),
      utilRepo: ds.getRepository(EquipmentUtilization),
      fieldRepo: ds.getRepository(Field),
    };
  }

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
    const baseWhere = status && this.isValidStatus(status) ? { status } : {};
    const rows = await (await this._repos()).repo.find({
      where: this.scopedWhere(user, baseWhere),
      order: { createdAt: 'DESC' },
      relations: { assignedField: true },
    });
    return rows.map((r) => this.toSummary(r));
  }

  async getOne(user: User, id: string): Promise<EquipmentSummary> {
    const row = await (await this._repos()).repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen gép: ${id}`);
    }
    return this.toSummary(row);
  }

  private isValidStatus(s: string): s is EquipmentStatus {
    return (VALID_STATUSES as ReadonlyArray<string>).includes(s);
  }

  private async resolveAssigned(
    user: User,
    id: string | null | undefined,
  ): Promise<Field | null> {
    if (!id) return null;
    const f = await (await this._repos()).fieldRepo.findOne({ where: { id } });
    if (!f) {
      throw new BadRequestError(`Nincs ilyen terület: ${id}`);
    }
    const scope = effectiveOwnerId(user);
    if (f.ownerId !== null && f.ownerId !== scope) {
      throw new BadRequestError(
        'A megadott terület nem a saját környezetedben van.',
      );
    }
    return f;
  }

  async create(user: User, dto: CreateEquipmentDto): Promise<EquipmentSummary> {
    const status: EquipmentStatus = dto.status ?? 'available';
    const assignedField = await this.resolveAssigned(user, dto.assignedFieldId);
    const row = (await this._repos()).repo.create({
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
    const saved = await (await this._repos()).repo.save(row);
    await activityService.log(
      'Új gép',
      `${saved.name} hozzáadva a flottához`,
      'equipment',
      effectiveOwnerId(user),
    );
    return this.getOne(user, saved.id);
  }

  async update(
    user: User,
    id: string,
    dto: UpdateEquipmentDto,
  ): Promise<EquipmentSummary> {
    const row = await (await this._repos()).repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen gép: ${id}`);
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
      row.assignedField = await this.resolveAssigned(user, dto.assignedFieldId);
    }
    await (await this._repos()).repo.save(row);
    return this.getOne(user, id);
  }

  async attachImage(
    user: User,
    id: string,
    file: { buffer: Buffer; mimetype: string },
  ): Promise<EquipmentSummary> {
    const row = await (await this._repos()).repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen gép: ${id}`);
    }
    const ext = EXT_BY_MIME[file.mimetype];
    if (!ext) {
      throw new BadRequestError('Csak kép: JPEG, PNG, WebP vagy GIF.');
    }
    const uploadsDir = join(process.cwd(), 'uploads', 'equipment');
    await fsp.mkdir(uploadsDir, { recursive: true });
    const filename = `${id}-${Date.now()}.${ext}`;
    await fsp.writeFile(join(uploadsDir, filename), file.buffer);

    const previous = row.imageUrl;
    row.imageUrl = `/uploads/equipment/${filename}`;
    await (await this._repos()).repo.save(row);

    if (previous && previous.startsWith('/uploads/equipment/')) {
      const oldName = previous.slice('/uploads/equipment/'.length);
      if (oldName && oldName !== filename) {
        await fsp.unlink(join(uploadsDir, oldName)).catch(() => undefined);
      }
    }
    return this.getOne(user, id);
  }

  async detachImage(user: User, id: string): Promise<EquipmentSummary> {
    const row = await (await this._repos()).repo.findOne({
      where: this.scopedWhere(user, { id }),
      relations: { assignedField: true },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen gép: ${id}`);
    }
    const previous = row.imageUrl;
    row.imageUrl = null;
    await (await this._repos()).repo.save(row);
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

  async remove(user: User, id: string): Promise<{ deleted: true; id: string }> {
    const row = await (await this._repos()).repo.findOne({
      where: this.scopedWhere(user, { id }),
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen gép: ${id}`);
    }
    await (await this._repos()).repo.remove(row);
    await activityService.log(
      'Gép törölve',
      `${row.name} eltávolítva a flottából`,
      'equipment',
      effectiveOwnerId(user),
    );
    return { deleted: true, id };
  }

  async stats(user: User): Promise<FleetStats> {
    const rows = await (await this._repos()).repo.find({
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

    const equipments = await (await this._repos()).repo.find({
      where: this.scopedWhere(user),
      order: { createdAt: 'DESC' },
    });
    if (equipments.length === 0) return [];

    const ids = equipments.map((e) => e.id);
    const utils = await (await this._repos()).utilRepo.find({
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
    const eq = await (await this._repos()).repo.findOne({
      where: this.scopedWhere(user, { id: equipmentId }),
    });
    if (!eq) {
      throw new NotFoundError(`Nincs ilyen gép: ${equipmentId}`);
    }
    const day = dto.day.slice(0, 10);
    const existing = await (await this._repos()).utilRepo.findOne({
      where: { equipment: { id: equipmentId }, day },
      relations: { equipment: true },
    });
    if (existing) {
      existing.hours = String(dto.hours);
      return (await this._repos()).utilRepo.save(existing);
    }
    const row = (await this._repos()).utilRepo.create({
      equipment: eq,
      day,
      hours: String(dto.hours),
    });
    return (await this._repos()).utilRepo.save(row);
  }

  async countAll(user: User): Promise<number> {
    return (await this._repos()).repo.count({
      where: this.scopedWhere(user),
    });
  }
}

export const equipmentService = new EquipmentService();
