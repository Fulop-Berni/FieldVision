import { IsNull, Repository } from 'typeorm';
import { effectiveOwnerId } from '../auth/scope';
import { User } from '../entities/user.entity';
import { checkStereo70Bounds } from '@fieldvision/shared/geo/stereo70-bounds';
import { stereo70ToLngLat } from '../crs/stereo70';
import { CreateFieldStereo70Dto } from '../dto/create-field-stereo70.dto';
import { FieldGeometryWgs84 } from '../entities/field-geometry-wgs84.entity';
import { FieldInputStereo70 } from '../entities/field-input-stereo70.entity';
import type { Wgs84GeoJson } from '../entities/geojson.types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const PROJ4_VERSION = require('proj4/package.json').version as string;
const TRANSFORM_LIBRARY = `proj4@${PROJ4_VERSION}`;

/** Flat JSON response shape: the wgs84↔input ref is broken to keep Nest's serializer from infinite-looping into a 500. */
export type Stereo70Response = {
  id: string;
  crs: string;
  geometryJson: [number, number][][];
  sourceText: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  wgs84Geometry: {
    id: string;
    geojson: Wgs84GeoJson;
    transformLibrary: string | null;
    transformedAt: Date;
  } | null;
};

import { getDataSource } from '../db/data-source';
import { BadRequestError, NotFoundError } from '../http/errors';

class FieldGeometryService {
  private async _repos() {
    const ds = await getDataSource();
    return {
      stereoRepo: ds.getRepository(FieldInputStereo70),
      wgs84Repo: ds.getRepository(FieldGeometryWgs84),
    };
  }

    private validateRings(rings: [number, number][][]): void {
    if (!Array.isArray(rings) || rings.length === 0) {
      throw new BadRequestError('Legalább egy gyűrű szükséges.');
    }
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      if (!Array.isArray(ring) || ring.length < 3) {
        throw new BadRequestError(
          `A(z) ${i + 1}. gyűrűben legalább 3 [E,N] pont kell.`,
        );
      }
      for (let j = 0; j < ring.length; j++) {
        const p = ring[j];
        if (
          !Array.isArray(p) ||
          p.length !== 2 ||
          typeof p[0] !== 'number' ||
          typeof p[1] !== 'number' ||
          !Number.isFinite(p[0]) ||
          !Number.isFinite(p[1])
        ) {
          throw new BadRequestError(
            `Érvénytelen pont a(z) ${i + 1}. gyűrű ${j + 1}. helyén: [E,N] számok kellenek.`,
          );
        }
        const boundsErr = checkStereo70Bounds(p[0], p[1]);
        if (boundsErr) {
          throw new BadRequestError(
            `${boundsErr} (gyűrű ${i + 1}, pont ${j + 1})`,
          );
        }
      }
    }
  }

  private closeRing(ring: [number, number][]): [number, number][] {
    if (ring.length === 0) return ring;
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) return ring;
    return [...ring, first];
  }

  stereoRingsToGeoJson(rings: [number, number][][]): Wgs84GeoJson {
    const linearRings = rings.map((ring) => {
      const closed = this.closeRing(ring);
      return closed.map(([e, n]) => {
        const [lng, lat] = stereo70ToLngLat(e, n);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) {
          throw new BadRequestError(
            `Érvénytelen Stereo 70 koordináta: E=${e}, N=${n} (vetítés eredménye nem szám).`,
          );
        }
        return [lng, lat] as [number, number];
      });
    });

    if (linearRings.length === 1) {
      return { type: 'Polygon', coordinates: linearRings };
    }
    return {
      type: 'MultiPolygon',
      coordinates: linearRings.map((r) => [r]),
    };
  }

  private canAccess(user: User, row: FieldInputStereo70): boolean {
    const scope = effectiveOwnerId(user);
    return row.ownerId === null || row.ownerId === scope;
  }

  private toStereo70Response(row: FieldInputStereo70): Stereo70Response {
    const w = row.wgs84Geometry;
    return {
      id: row.id,
      crs: row.crs,
      geometryJson: row.geometryJson,
      sourceText: row.sourceText,
      metadata: row.metadata,
      createdAt: row.createdAt,
      wgs84Geometry: w
        ? {
            id: w.id,
            geojson: w.geojson,
            transformLibrary: w.transformLibrary,
            transformedAt: w.transformedAt,
          }
        : null,
    };
  }

  async createFromStereo70(user: User, dto: CreateFieldStereo70Dto) {
    this.validateRings(dto.rings);
    const crs = dto.crs?.trim() || 'EPSG:3844';
    if (crs !== 'EPSG:3844') {
      throw new BadRequestError(
        'Egyelőre csak EPSG:3844 (Román Stereo 70) támogatott.',
      );
    }

    const geojson = this.stereoRingsToGeoJson(dto.rings);
    const now = new Date();

    const input = (await this._repos()).stereoRepo.create({
      crs,
      geometryJson: dto.rings,
      sourceText: dto.sourceText ?? null,
      metadata: dto.metadata ?? null,
      ownerId: effectiveOwnerId(user),
    });
    await (await this._repos()).stereoRepo.save(input);

    const wgs84 = (await this._repos()).wgs84Repo.create({
      stereo70Input: input,
      geojson,
      transformLibrary: TRANSFORM_LIBRARY,
      transformedAt: now,
    });
    await (await this._repos()).wgs84Repo.save(wgs84);

    const saved = await this.findStereo70ByIdEntity(user, input.id);
    return this.toStereo70Response(saved);
  }

  async findAllStereo70(user: User): Promise<Stereo70Response[]> {
    const scope = effectiveOwnerId(user);
    const rows = await (await this._repos()).stereoRepo.find({
      where: [{ ownerId: scope }, { ownerId: IsNull() }],
      order: { createdAt: 'DESC' },
      relations: { wgs84Geometry: true },
    });
    return rows.map((r) => this.toStereo70Response(r));
  }

  async findStereo70ById(user: User, id: string): Promise<Stereo70Response> {
    const row = await this.findStereo70ByIdEntity(user, id);
    return this.toStereo70Response(row);
  }

  private async findStereo70ByIdEntity(
    user: User,
    id: string,
  ): Promise<FieldInputStereo70> {
    const row = await (await this._repos()).stereoRepo.findOne({
      where: { id },
      relations: { wgs84Geometry: true },
    });
    if (!row || !this.canAccess(user, row)) {
      throw new NotFoundError(`Nincs ilyen Stereo70 bevitel: ${id}`);
    }
    return row;
  }

  async findWgs84ById(user: User, id: string) {
    const row = await (await this._repos()).wgs84Repo.findOne({
      where: { id },
      relations: { stereo70Input: true },
    });
    if (!row) {
      throw new NotFoundError(`Nincs ilyen WGS84 geometria: ${id}`);
    }
    const si = row.stereo70Input;
    if (si && !this.canAccess(user, si)) {
      throw new NotFoundError(`Nincs ilyen WGS84 geometria: ${id}`);
    }
    return {
      id: row.id,
      geojson: row.geojson,
      transformLibrary: row.transformLibrary,
      transformedAt: row.transformedAt,
      stereo70InputId: si?.id ?? null,
    };
  }

  async reprojectStereo70ToWgs84(user: User, stereo70Id: string) {
    const input = await this.findStereo70ByIdEntity(user, stereo70Id);

    const geojson = this.stereoRingsToGeoJson(input.geometryJson);
    const now = new Date();

    if (input.wgs84Geometry) {
      input.wgs84Geometry.geojson = geojson;
      input.wgs84Geometry.transformLibrary = TRANSFORM_LIBRARY;
      input.wgs84Geometry.transformedAt = now;
      await (await this._repos()).wgs84Repo.save(input.wgs84Geometry);
    } else {
      const wgs84 = (await this._repos()).wgs84Repo.create({
        stereo70Input: input,
        geojson,
        transformLibrary: TRANSFORM_LIBRARY,
        transformedAt: now,
      });
      await (await this._repos()).wgs84Repo.save(wgs84);
    }

    return this.findStereo70ById(user, stereo70Id);
  }

  async removeStereo70(user: User, id: string) {
    const input = await this.findStereo70ByIdEntity(user, id);
    if (input.wgs84Geometry) {
      await (await this._repos()).wgs84Repo.remove(input.wgs84Geometry);
    }
    await (await this._repos()).stereoRepo.remove(input);
    return { deleted: true, id };
  }
}

export const fieldGeometryService = new FieldGeometryService();
