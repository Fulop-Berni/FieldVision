import { Repository } from 'typeorm';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../entities/user.entity';
import {
  BUILTIN_OPERATIONS,
  BUILTIN_OPERATION_KEYS,
  builtinTypeByKey,
} from '@fieldvision/shared/builtin-types';
import { CreateOperationTypeDto } from '../dto/create-operation-type.dto';
import { UpdateOperationTypeDto } from '../dto/update-operation-type.dto';
import { OperationType } from '../entities/operation-type.entity';

export type OperationTypeSummary = {
  id: string;
  key: string;
  label: string;
  color: string | null;
  builtin: boolean;
  createdAt: Date | null;
};

import { getDataSource } from '../db/data-source';
import { BadRequestError, NotFoundError, ConflictError } from '../http/errors';

class OperationTypeService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      repo: ds.getRepository(OperationType),
    };
  }

    private toSummary(row: OperationType): OperationTypeSummary {
    return {
      id: row.id,
      key: row.key,
      label: row.label,
      color: row.color,
      builtin: false,
      createdAt: row.createdAt,
    };
  }

  private builtins(): OperationTypeSummary[] {
    return BUILTIN_OPERATIONS.map((b) => ({
      id: `builtin:${b.key}`,
      key: b.key,
      label: b.label,
      color: b.color,
      builtin: true,
      createdAt: null,
    }));
  }

  async list(user: User): Promise<OperationTypeSummary[]> {
    const scope = effectiveOwnerId(user);
    const rows = scope
      ? await (await this._repos()).repo.find({
          where: { ownerId: scope },
          order: { createdAt: 'ASC' },
        })
      : [];
    return [...this.builtins(), ...rows.map((r) => this.toSummary(r))];
  }

  async create(
    user: User,
    dto: CreateOperationTypeDto,
  ): Promise<OperationTypeSummary> {
    const key = dto.key.trim();
    if ((BUILTIN_OPERATION_KEYS as ReadonlyArray<string>).includes(key)) {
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
    dto: UpdateOperationTypeDto,
  ): Promise<OperationTypeSummary> {
    const ownerId = effectiveOwnerId(user);
    const row = await (await this._repos()).repo.findOne({ where: { id, ownerId } });
    if (!row) {
      throw new NotFoundError('Nincs ilyen művelet típus.');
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
      throw new NotFoundError('Nincs ilyen művelet típus.');
    }
    await (await this._repos()).repo.remove(row);
    return { deleted: true, id };
  }

  /** Resolved label for a key (built-in or owner-custom), or null if unknown. */
  async resolveLabel(user: User, key: string): Promise<string | null> {
    const builtin = builtinTypeByKey(BUILTIN_OPERATIONS, key);
    if (builtin) return builtin.label;
    const ownerId = effectiveOwnerId(user);
    if (!ownerId) return null;
    const row = await (await this._repos()).repo.findOne({ where: { ownerId, key } });
    return row?.label ?? null;
  }

  /** Resolved color (built-in or owner-custom), or null if unknown / no custom color set. */
  async resolveColor(user: User, key: string): Promise<string | null> {
    const builtin = builtinTypeByKey(BUILTIN_OPERATIONS, key);
    if (builtin) return builtin.color;
    const ownerId = effectiveOwnerId(user);
    if (!ownerId) return null;
    const row = await (await this._repos()).repo.findOne({ where: { ownerId, key } });
    return row?.color ?? null;
  }
}

export const operationTypeService = new OperationTypeService();
