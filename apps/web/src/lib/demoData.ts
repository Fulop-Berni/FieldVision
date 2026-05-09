/**
 * Vizuális konstansok és statikus címkék.
 * Az eredeti demo táblázatok lekerültek — minden adat a Postgres-ből, a NestJS API-n keresztül érkezik
 * (lásd: lib/fieldsApi.ts, equipmentApi.ts, operationsApi.ts, dashboardApi.ts, activityApi.ts, weatherApi.ts).
 */

export type CropKey =
  | 'wheat'
  | 'corn'
  | 'barley'
  | 'soybeans'
  | 'alfalfa'
  | 'fallow'

export const CROP_STYLE: Record<
  CropKey,
  { fill: string; stroke: string; label: string }
> = {
  wheat: { fill: 'rgba(230, 200, 74, 0.45)', stroke: '#c9a227', label: 'Búza' },
  corn: { fill: 'rgba(72, 187, 120, 0.45)', stroke: '#2f855a', label: 'Kukorica' },
  barley: { fill: 'rgba(197, 170, 130, 0.5)', stroke: '#8b7355', label: 'Árpa' },
  soybeans: { fill: 'rgba(90, 150, 220, 0.45)', stroke: '#2b6cb0', label: 'Szója' },
  alfalfa: { fill: 'rgba(132, 150, 90, 0.5)', stroke: '#5c6b3a', label: 'Lucerna' },
  fallow: { fill: 'rgba(140, 145, 155, 0.4)', stroke: '#6b7280', label: 'Borona' },
}

/** A bejelentkezett felhasználó helyettesítője — auth még nincs. */
export const DEMO_USER = {
  name: 'Kovács Anna',
  role: 'Gazda',
  initials: 'KA',
}
