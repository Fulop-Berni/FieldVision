import { IsNull, Repository } from 'typeorm';
import { activityService } from './activity';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../entities/user.entity';
import { FieldInputStereo70 } from '../entities/field-input-stereo70.entity';
import type { Wgs84GeoJson } from '../entities/geojson.types';
import { CreateFieldHistoryDto } from '../dto/create-history.dto';
import { CreateFieldDto } from '../dto/create-field.dto';
import { UpdateFieldDto } from '../dto/update-field.dto';
import { FieldHistoryEntry } from '../entities/field-history.entity';
import { Field } from '../entities/field.entity';

export type FieldGeometrySummary = {
  id: string;
  geojson: Wgs84GeoJson | null;
};

export type FieldSummary = {
  id: string;
  name: string;
  cropType: string;
  cropKey: string;
  sizeHa: number;
  status: string;
  harvestWindow: string | null;
  farmName: string | null;
  createdAt: Date;
  geometry: FieldGeometrySummary | null;
};

export type FieldDetail = FieldSummary & {
  owner: string | null;
  seasonTitle: string | null;
  planting: string | null;
  harvest: string | null;
  yieldEst: string | null;
  growth: string | null;
  soil: string | null;
  lastSample: string | null;
  weatherNote: string | null;
  soilNote: string | null;
  history: {
    id: string;
    season: string;
    crop: string;
    note: string | null;
    recordedAt: Date;
  }[];
};

import { getDataSource } from '../db/data-source';
import { BadRequestError, NotFoundError } from '../http/errors';

class FieldService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      fieldRepo: ds.getRepository(Field),
      historyRepo: ds.getRepository(FieldHistoryEntry),
      stereoRepo: ds.getRepository(FieldInputStereo70),
    };
  }

    private toSummary(row: Field): FieldSummary {
    const g = row.geometry;
    return {
      id: row.id,
      name: row.name,
      cropType: row.cropType,
      cropKey: row.cropKey,
      sizeHa: Number.parseFloat(row.sizeHa) || 0,
      status: row.status,
      harvestWindow: row.harvestWindow,
      farmName: row.farmName,
      createdAt: row.createdAt,
      geometry: g
        ? {
            id: g.id,
            geojson: g.wgs84Geometry?.geojson ?? null,
          }
        : null,
    };
  }

  private toDetail(row: Field): FieldDetail {
    const summary = this.toSummary(row);
    return {
      ...summary,
      owner: row.owner,
      seasonTitle: row.seasonTitle,
      planting: row.planting,
      harvest: row.harvest,
      yieldEst: row.yieldEst,
      growth: row.growth,
      soil: row.soil,
      lastSample: row.lastSample,
      weatherNote: row.weatherNote,
      soilNote: row.soilNote,
      history: (row.history ?? [])
        .slice()
        .sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())
        .map((h) => ({
          id: h.id,
          season: h.season,
          crop: h.crop,
          note: h.note,
          recordedAt: h.recordedAt,
        })),
    };
  }

  async list(user: User): Promise<FieldSummary[]> {
    const scope = effectiveOwnerId(user);
    const rows = await (await this._repos()).fieldRepo.find({
      where: [{ ownerId: scope }, { ownerId: IsNull() }],
      order: { createdAt: 'DESC' },
      relations: { geometry: { wgs84Geometry: true } },
    });
    return rows.map((r) => this.toSummary(r));
  }

  async detail(user: User, id: string): Promise<FieldDetail> {
    const scope = effectiveOwnerId(user);
    const row = await (await this._repos()).fieldRepo.findOne({
      where: [
        { id, ownerId: scope },
        { id, ownerId: IsNull() },
      ],
      relations: {
        geometry: { wgs84Geometry: true },
        history: true,
      },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen terület: ${id}`);
    }
    return this.toDetail(row);
  }

  private async resolveGeometry(
    user: User,
    id: string | undefined,
  ): Promise<FieldInputStereo70 | null> {
    if (!id) return null;
    const g = await (await this._repos()).stereoRepo.findOne({ where: { id } });
    if (!g) {
      throw new BadRequestError(
        `Nincs ilyen geometria (Stereo70 bevitel): ${id}`,
      );
    }
    const scope = effectiveOwnerId(user);
    if (g.ownerId !== null && g.ownerId !== scope) {
      throw new BadRequestError(
        `A geometria nem a te környezetedhez tartozik: ${id}`,
      );
    }
    return g;
  }

  async create(user: User, dto: CreateFieldDto): Promise<FieldDetail> {
    const geometry = await this.resolveGeometry(user, dto.geometryInputId);
    const row = (await this._repos()).fieldRepo.create({
      name: dto.name.trim(),
      cropType: dto.cropType.trim(),
      cropKey: dto.cropKey.trim(),
      sizeHa: String(dto.sizeHa ?? 0),
      status: dto.status?.trim() || 'Aktív',
      harvestWindow: dto.harvestWindow?.trim() ?? null,
      farmName: dto.farmName?.trim() ?? null,
      owner: dto.owner?.trim() ?? null,
      seasonTitle: dto.seasonTitle?.trim() ?? null,
      planting: dto.planting?.trim() ?? null,
      harvest: dto.harvest?.trim() ?? null,
      yieldEst: dto.yieldEst?.trim() ?? null,
      growth: dto.growth?.trim() ?? null,
      soil: dto.soil?.trim() ?? null,
      lastSample: dto.lastSample?.trim() ?? null,
      weatherNote: dto.weatherNote ?? null,
      soilNote: dto.soilNote ?? null,
      geometry,
      ownerId: effectiveOwnerId(user),
    });
    const saved = await (await this._repos()).fieldRepo.save(row);
    await activityService.log(
      'Új terület',
      `${saved.name} — ${saved.cropType}`,
      'field',
      effectiveOwnerId(user),
    );
    return this.detail(user, saved.id);
  }

  async update(
    user: User,
    id: string,
    dto: UpdateFieldDto,
  ): Promise<FieldDetail> {
    const scope = effectiveOwnerId(user);
    const row = await (await this._repos()).fieldRepo.findOne({
      where: [
        { id, ownerId: scope },
        { id, ownerId: IsNull() },
      ],
      relations: { geometry: true },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen terület: ${id}`);
    }

    if (dto.name !== undefined) row.name = dto.name.trim();
    if (dto.cropType !== undefined) row.cropType = dto.cropType.trim();
    if (dto.cropKey !== undefined) row.cropKey = dto.cropKey.trim();
    if (dto.sizeHa !== undefined) row.sizeHa = String(dto.sizeHa);
    if (dto.status !== undefined) row.status = dto.status.trim() || 'Aktív';
    if (dto.harvestWindow !== undefined)
      row.harvestWindow = dto.harvestWindow?.trim() ?? null;
    if (dto.farmName !== undefined) row.farmName = dto.farmName?.trim() ?? null;
    if (dto.owner !== undefined) row.owner = dto.owner?.trim() ?? null;
    if (dto.seasonTitle !== undefined)
      row.seasonTitle = dto.seasonTitle?.trim() ?? null;
    if (dto.planting !== undefined) row.planting = dto.planting?.trim() ?? null;
    if (dto.harvest !== undefined) row.harvest = dto.harvest?.trim() ?? null;
    if (dto.yieldEst !== undefined) row.yieldEst = dto.yieldEst?.trim() ?? null;
    if (dto.growth !== undefined) row.growth = dto.growth?.trim() ?? null;
    if (dto.soil !== undefined) row.soil = dto.soil?.trim() ?? null;
    if (dto.lastSample !== undefined)
      row.lastSample = dto.lastSample?.trim() ?? null;
    if (dto.weatherNote !== undefined)
      row.weatherNote = dto.weatherNote ?? null;
    if (dto.soilNote !== undefined) row.soilNote = dto.soilNote ?? null;
    if (dto.geometryInputId !== undefined) {
      row.geometry = await this.resolveGeometry(
        user,
        dto.geometryInputId ?? undefined,
      );
    }
    await (await this._repos()).fieldRepo.save(row);
    return this.detail(user, id);
  }

  async remove(user: User, id: string): Promise<{ deleted: true; id: string }> {
    const scope = effectiveOwnerId(user);
    const row = await (await this._repos()).fieldRepo.findOne({
      where: [
        { id, ownerId: scope },
        { id, ownerId: IsNull() },
      ],
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen terület: ${id}`);
    }
    await (await this._repos()).fieldRepo.remove(row);
    await activityService.log(
      'Terület törölve',
      `${row.name} eltávolítva`,
      'field',
      effectiveOwnerId(user),
    );
    return { deleted: true, id };
  }

  async addHistory(
    user: User,
    fieldId: string,
    dto: CreateFieldHistoryDto,
  ): Promise<FieldHistoryEntry> {
    const scope = effectiveOwnerId(user);
    const field = await (await this._repos()).fieldRepo.findOne({
      where: [
        { id: fieldId, ownerId: scope },
        { id: fieldId, ownerId: IsNull() },
      ],
    });
    if (!field) {
      throw new NotFoundError(`Nincs ilyen terület: ${fieldId}`);
    }
    const entry = (await this._repos()).historyRepo.create({
      field,
      season: dto.season.trim(),
      crop: dto.crop.trim(),
      note: dto.note?.trim() ?? null,
    });
    return (await this._repos()).historyRepo.save(entry);
  }

  async removeHistory(
    user: User,
    fieldId: string,
    entryId: string,
  ): Promise<{ deleted: true; id: string }> {
    const scope = effectiveOwnerId(user);
    const entry = await (await this._repos()).historyRepo.findOne({
      where: { id: entryId },
      relations: { field: true },
    });
    if (
      !entry ||
      entry.field.id !== fieldId ||
      (entry.field.ownerId !== null && entry.field.ownerId !== scope)
    ) {
      throw new NotFoundError(`Nincs ilyen előzmény: ${entryId}`);
    }
    await (await this._repos()).historyRepo.remove(entry);
    return { deleted: true, id: entryId };
  }

  async countAll(user: User): Promise<number> {
    const scope = effectiveOwnerId(user);
    return (await this._repos()).fieldRepo.count({
      where: [{ ownerId: scope }, { ownerId: IsNull() }],
    });
  }

  async sumYieldEstTons(user: User): Promise<number> {
    // yield_est is free-text ("7,2 t/ha") — best-effort numeric extraction for the dashboard.
    const scope = effectiveOwnerId(user);
    const rows = await (await this._repos()).fieldRepo
      .createQueryBuilder('f')
      .select(['f.yield_est AS yield_est', 'f.size_ha AS size_ha'])
      .where('f.yield_est IS NOT NULL')
      .andWhere('(f.owner_id = :scope OR f.owner_id IS NULL)', { scope })
      .getRawMany<{ yield_est: string | null; size_ha: string | null }>();
    let total = 0;
    for (const r of rows) {
      const m = (r.yield_est ?? '').match(/(\d+(?:[.,]\d+)?)/);
      if (!m) continue;
      const perHa = Number.parseFloat(m[1]!.replace(',', '.'));
      const ha = Number.parseFloat(r.size_ha ?? '0');
      if (Number.isFinite(perHa) && Number.isFinite(ha)) {
        total += perHa * ha;
      }
    }
    return Math.round(total * 10) / 10;
  }
}

export const fieldService = new FieldService();
