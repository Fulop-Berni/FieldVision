import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { stereo70ToLngLat } from '../crs/stereo70'
import { CreateFieldStereo70Dto } from './dto/create-field-stereo70.dto'
import { FieldGeometryWgs84 } from './field-geometry-wgs84.entity'
import { FieldInputStereo70 } from './field-input-stereo70.entity'
import type { Wgs84GeoJson } from './geojson.types'

// eslint-disable-next-line @typescript-eslint/no-require-imports
const PROJ4_VERSION = require('proj4/package.json').version as string
const TRANSFORM_LIBRARY = `proj4@${PROJ4_VERSION}`

@Injectable()
export class FieldGeometryService {
  constructor(
    @InjectRepository(FieldInputStereo70)
    private readonly stereoRepo: Repository<FieldInputStereo70>,
    @InjectRepository(FieldGeometryWgs84)
    private readonly wgs84Repo: Repository<FieldGeometryWgs84>,
  ) {}

  private validateRings(rings: [number, number][][]): void {
    if (!Array.isArray(rings) || rings.length === 0) {
      throw new BadRequestException('Legalább egy gyűrű szükséges.')
    }
    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i]
      if (!Array.isArray(ring) || ring.length < 3) {
        throw new BadRequestException(
          `A(z) ${i + 1}. gyűrűben legalább 3 [E,N] pont kell.`,
        )
      }
      for (let j = 0; j < ring.length; j++) {
        const p = ring[j]
        if (
          !Array.isArray(p) ||
          p.length !== 2 ||
          typeof p[0] !== 'number' ||
          typeof p[1] !== 'number' ||
          !Number.isFinite(p[0]) ||
          !Number.isFinite(p[1])
        ) {
          throw new BadRequestException(
            `Érvénytelen pont a(z) ${i + 1}. gyűrű ${j + 1}. helyén: [E,N] számok kellenek.`,
          )
        }
      }
    }
  }

  private closeRing(ring: [number, number][]): [number, number][] {
    if (ring.length === 0) return ring
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] === last[0] && first[1] === last[1]) return ring
    return [...ring, first]
  }

  stereoRingsToGeoJson(rings: [number, number][][]): Wgs84GeoJson {
    const linearRings = rings.map((ring) => {
      const closed = this.closeRing(ring)
      return closed.map(([e, n]) => stereo70ToLngLat(e, n))
    })

    if (linearRings.length === 1) {
      return { type: 'Polygon', coordinates: linearRings }
    }
    return {
      type: 'MultiPolygon',
      coordinates: linearRings.map((r) => [r]),
    }
  }

  async createFromStereo70(dto: CreateFieldStereo70Dto) {
    this.validateRings(dto.rings)
    const crs = dto.crs?.trim() || 'EPSG:3844'
    if (crs !== 'EPSG:3844') {
      throw new BadRequestException(
        'Egyelőre csak EPSG:3844 (Román Stereo 70) támogatott.',
      )
    }

    const geojson = this.stereoRingsToGeoJson(dto.rings)
    const now = new Date()

    const input = this.stereoRepo.create({
      crs,
      geometryJson: dto.rings,
      sourceText: dto.sourceText ?? null,
      metadata: dto.metadata ?? null,
    })
    await this.stereoRepo.save(input)

    const wgs84 = this.wgs84Repo.create({
      stereo70Input: input,
      geojson,
      transformLibrary: TRANSFORM_LIBRARY,
      transformedAt: now,
    })
    await this.wgs84Repo.save(wgs84)

    return this.findStereo70ById(input.id)
  }

  async findAllStereo70() {
    return this.stereoRepo.find({
      order: { createdAt: 'DESC' },
      relations: { wgs84Geometry: true },
    })
  }

  async findStereo70ById(id: string) {
    const row = await this.stereoRepo.findOne({
      where: { id },
      relations: { wgs84Geometry: true },
    })
    if (!row) {
      throw new NotFoundException(`Nincs ilyen Stereo70 bevitel: ${id}`)
    }
    return row
  }

  async findWgs84ById(id: string) {
    const row = await this.wgs84Repo.findOne({
      where: { id },
      relations: { stereo70Input: true },
    })
    if (!row) {
      throw new NotFoundException(`Nincs ilyen WGS84 geometria: ${id}`)
    }
    return row
  }

  async reprojectStereo70ToWgs84(stereo70Id: string) {
    const input = await this.stereoRepo.findOne({
      where: { id: stereo70Id },
      relations: { wgs84Geometry: true },
    })
    if (!input) {
      throw new NotFoundException(`Nincs ilyen Stereo70 bevitel: ${stereo70Id}`)
    }

    const geojson = this.stereoRingsToGeoJson(input.geometryJson)
    const now = new Date()

    if (input.wgs84Geometry) {
      input.wgs84Geometry.geojson = geojson
      input.wgs84Geometry.transformLibrary = TRANSFORM_LIBRARY
      input.wgs84Geometry.transformedAt = now
      await this.wgs84Repo.save(input.wgs84Geometry)
    } else {
      const wgs84 = this.wgs84Repo.create({
        stereo70Input: input,
        geojson,
        transformLibrary: TRANSFORM_LIBRARY,
        transformedAt: now,
      })
      await this.wgs84Repo.save(wgs84)
    }

    return this.findStereo70ById(stereo70Id)
  }

  async removeStereo70(id: string) {
    const input = await this.stereoRepo.findOne({ where: { id } })
    if (!input) {
      throw new NotFoundException(`Nincs ilyen Stereo70 bevitel: ${id}`)
    }
    await this.stereoRepo.remove(input)
    return { deleted: true, id }
  }
}
