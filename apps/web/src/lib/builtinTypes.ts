/**
 * Beépített típuskulcsok — a szerverrel kéz-a-kézben karban tartva
 * (lásd: apps/api/src/common/builtin-types.ts).
 *
 * A dropdownok ezeket a kulcsokat egyesítik az aktuális tulajdonos egyedi
 * típusaival, amiket a /crop-types és /operation-types végpontokról kérünk le.
 */

export type BuiltinTypeDef = {
  readonly key: string
  readonly label: string
  readonly color: string
}

export const BUILTIN_CROP_KEYS = [
  'wheat',
  'corn',
  'barley',
  'soybeans',
  'alfalfa',
  'fallow',
] as const

export const BUILTIN_CROPS: ReadonlyArray<BuiltinTypeDef> = [
  { key: 'wheat', label: 'Búza', color: '#c9a227' },
  { key: 'corn', label: 'Kukorica', color: '#2f855a' },
  { key: 'barley', label: 'Árpa', color: '#8b7355' },
  { key: 'soybeans', label: 'Szója', color: '#2b6cb0' },
  { key: 'alfalfa', label: 'Lucerna', color: '#5c6b3a' },
  { key: 'fallow', label: 'Borona', color: '#6b7280' },
]

export const BUILTIN_OPERATION_KEYS = [
  'sowing',
  'fertilizing',
  'irrigation',
  'harvesting',
  'pesticide',
] as const

export const BUILTIN_OPERATIONS: ReadonlyArray<BuiltinTypeDef> = [
  { key: 'sowing', label: 'Vetés', color: '#3182ce' },
  { key: 'fertilizing', label: 'Trágyázás', color: '#38a169' },
  { key: 'irrigation', label: 'Öntözés', color: '#319795' },
  { key: 'harvesting', label: 'Aratás', color: '#805ad5' },
  { key: 'pesticide', label: 'Növényvédő', color: '#dd6b20' },
]
