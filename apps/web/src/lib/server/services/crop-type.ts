import { Repository } from 'typeorm';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../entities/user.entity';
import {
  BUILTIN_CROPS,
  BUILTIN_CROP_KEYS,
  builtinTypeByKey,
} from '@fieldvision/shared/builtin-types';
import { CropType } from '../entities/crop-type.entity';
import { CreateCropTypeDto } from '../dto/create-crop-type.dto';
import { UpdateCropTypeDto } from '../dto/update-crop-type.dto';

export type CropTypeSummary = {
  id: string;
  key: string;
  label: string;
  color: string | null;
  builtin: boolean;
  createdAt: Date | null;
};

import { getDataSource } from '../db/data-source';
import { BadRequestError, NotFoundError, ConflictError } from '../http/errors';

class CropTypeService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      repo: ds.getRepository(CropType),
    };
  }

    private toSummary(row: CropType): CropTypeSummary {
    return {
      id: row.id,
      key: row.key,
      label: row.label,
      color: row.color,
      builtin: false,
      createdAt: row.createdAt,
    };
  }

  private builtins(): CropTypeSummary[] {
    return BUILTIN_CROPS.map((b) => ({
      id: `builtin:${b.key}`,
      key: b.key,
      label: b.label,
      color: b.color,
      builtin: true,
      createdAt: null,
    }));
  }

  async list(user: User): Promise<CropTypeSummary[]> {
    const scope = effectiveOwnerId(user);
    const rows = scope
      ? await (await this._repos()).repo.find({
          where: { ownerId: scope },
          order: { createdAt: 'ASC' },
        })
      : [];
    return [...this.builtins(), ...rows.map((r) => this.toSummary(r))];
  }

  async create(user: User, dto: CreateCropTypeDto): Promise<CropTypeSummary> {
    const key = dto.key.trim();
    if ((BUILTIN_CROP_KEYS as ReadonlyArray<string>).includes(key)) {
      throw new BadRequestError(`Beépített kulcs: ${key}`);
    }
    const ownerId = effectiveOwnerId(user);
    if (!ownerId) {
      throw new BadRequestError('Nincs aktív tulajdonosi környezet.');
    }
    const existing = await (await this._repos()).repo.findOne({ where: { ownerId, key } });
    if (existing) {
      throw new ConflictError(`Ez a kulcs már létezik: ${key}`);
    }
    const row = (await this._repos()).repo.create({
      key,
      label: dto.label.trim(),
      color: dto.color?.trim() || null,
      ownerId,
    });
    const saved = await (await this._repos()).repo.save(row);
    return this.toSummary(saved);
  }

  async update(
    user: User,
    id: string,
    dto: UpdateCropTypeDto,
  ): Promise<CropTypeSummary> {
    const ownerId = effectiveOwnerId(user);
    const row = await (await this._repos()).repo.findOne({ where: { id, ownerId } });
    if (!row) {
      throw new NotFoundError('Nincs ilyen növény típus.');
    }
    if (dto.label !== undefined) row.label = dto.label.trim();
    if (dto.color !== undefined) row.color = dto.color?.trim() || null;
    const saved = await (await this._repos()).repo.save(row);
    return this.toSummary(saved);
  }

  async remove(user: User, id: string): Promise<{ deleted: true; id: string }> {
    const ownerId = effectiveOwnerId(user);
    const row = await (await this._repos()).repo.findOne({ where: { id, ownerId } });
    if (!row) {
      throw new NotFoundError('Nincs ilyen növény típus.');
    }
    await (await this._repos()).repo.remove(row);
    return { deleted: true, id };
  }

  /** Returns the resolved label for a key, or null if the key is unknown for this user. */
  async resolveLabel(user: User, key: string): Promise<string | null> {
    const builtin = builtinTypeByKey(BUILTIN_CROPS, key);
    if (builtin) return builtin.label;
    const ownerId = effectiveOwnerId(user);
    if (!ownerId) return null;
    const row = await (await this._repos()).repo.findOne({ where: { ownerId, key } });
    return row?.label ?? null;
  }
}

export const cropTypeService = new CropTypeService();
