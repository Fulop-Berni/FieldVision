/** Statikus demo adatok — később lecserélhető API / store rétegre. */

export type CropKey = 'wheat' | 'corn' | 'barley' | 'soybeans' | 'alfalfa' | 'fallow'

export type DemoField = {
  id: string
  cropType: string
  cropKey: CropKey
  sizeHa: number
  status: string
  harvestWindow: string
  farmName: string
  /** WGS84, [lat, lng][] zárt gyűrű (utolsó = első) */
  ringLatLng: [number, number][]
}

/** Istvánháza körüli példa-poligonok (lat, lng) */
export const DEMO_FIELDS: DemoField[] = [
  {
    id: 'A-01',
    cropType: 'Őszi búza',
    cropKey: 'wheat',
    sizeHa: 45.2,
    status: 'Aktív',
    harvestWindow: 'Szept 15 – Okt 5',
    farmName: 'Zöldvölgy major',
    ringLatLng: [
      [46.3942, 24.1008],
      [46.3965, 24.1062],
      [46.3928, 24.109],
      [46.3905, 24.1035],
      [46.3942, 24.1008],
    ],
  },
  {
    id: 'B-03',
    cropType: 'Kukorica',
    cropKey: 'corn',
    sizeHa: 32.0,
    status: 'Aktív',
    harvestWindow: 'Szept 20 – Okt 12',
    farmName: 'Zöldvölgy major',
    ringLatLng: [
      [46.398, 24.098],
      [46.4002, 24.103],
      [46.397, 24.1055],
      [46.395, 24.1005],
      [46.398, 24.098],
    ],
  },
  {
    id: 'C-02',
    cropType: 'Árpa',
    cropKey: 'barley',
    sizeHa: 28.5,
    status: 'Aktív',
    harvestWindow: 'Júl 10 – Júl 28',
    farmName: 'Malom-patak farm',
    ringLatLng: [
      [46.3895, 24.107],
      [46.3918, 24.112],
      [46.3875, 24.114],
      [46.386, 24.1085],
      [46.3895, 24.107],
    ],
  },
  {
    id: 'D-04',
    cropType: 'Szója',
    cropKey: 'soybeans',
    sizeHa: 51.0,
    status: 'Tervezett',
    harvestWindow: 'Okt 1 – Okt 20',
    farmName: 'Malom-patak farm',
    ringLatLng: [
      [46.401, 24.104],
      [46.4035, 24.1095],
      [46.3995, 24.1125],
      [46.3972, 24.107],
      [46.401, 24.104],
    ],
  },
  {
    id: 'E-01',
    cropType: 'Lucerna',
    cropKey: 'alfalfa',
    sizeHa: 18.0,
    status: 'Aktív',
    harvestWindow: 'Máj – Szept (több vágás)',
    farmName: 'Keleti-dűlő',
    ringLatLng: [
      [46.385, 24.098],
      [46.387, 24.1025],
      [46.3835, 24.1045],
      [46.382, 24.0995],
      [46.385, 24.098],
    ],
  },
  {
    id: 'F-12',
    cropType: 'Borona',
    cropKey: 'fallow',
    sizeHa: 12.4,
    status: 'Pihenő',
    harvestWindow: '—',
    farmName: 'Keleti-dűlő',
    ringLatLng: [
      [46.392, 24.112],
      [46.3938, 24.116],
      [46.3898, 24.1175],
      [46.3885, 24.113],
      [46.392, 24.112],
    ],
  },
]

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

export const DEMO_USER = {
  name: 'Kovács Anna',
  role: 'Gazda',
  initials: 'KA',
}

export const DASHBOARD_STATS = [
  {
    key: 'fields',
    label: 'Összes terület',
    value: String(DEMO_FIELDS.length),
    sub: '187 ha (demo)',
    icon: '📍',
    tone: 'green' as const,
  },
  {
    key: 'machinery',
    label: 'Aktív gépek',
    value: '8',
    sub: '6 használatban',
    icon: '🚜',
    tone: 'green' as const,
  },
  {
    key: 'ops',
    label: 'Függő műveletek',
    value: '5',
    sub: '2 sürgős',
    icon: '📋',
    tone: 'red' as const,
  },
  {
    key: 'yield',
    label: 'Havi hozam',
    value: '1 240 t',
    sub: '78% cél',
    icon: '🌾',
    tone: 'amber' as const,
  },
]

export const RECENT_ACTIVITY = [
  { title: 'Géppark', text: 'John Deere 6R — 100 üzemóra ellenőrzés', when: '28 órája' },
  { title: 'Terület frissítés', text: 'C-02 — öntözés befejezve', when: '3 napja' },
  { title: 'Talajminta', text: 'A-01 — N elemzés feltöltve', when: '1 hete' },
]

export const WEATHER_NOW = {
  label: 'Napos',
  tempC: 22,
  wind: '12 km/h ÉNY',
  humidity: '48%',
}

export const WEATHER_FORECAST = [
  { day: 'H', icon: '☀️', hi: 24, lo: 14, w: '10 km/h' },
  { day: 'K', icon: '⛅', hi: 22, lo: 13, w: '14 km/h' },
  { day: 'Sze', icon: '☀️', hi: 25, lo: 15, w: '8 km/h' },
  { day: 'Cs', icon: '🌧️', hi: 19, lo: 12, w: '22 km/h' },
  { day: 'P', icon: '⛅', hi: 21, lo: 11, w: '11 km/h' },
]

export type DemoEquipment = {
  id: string
  name: string
  status: 'in_use' | 'available' | 'maintenance'
  statusLabel: string
  specs: string
  assigned?: string
  alert?: string
  image: string
}

export const DEMO_EQUIPMENT: DemoEquipment[] = [
  {
    id: 'jd-6r',
    name: 'John Deere 6R 250 traktor',
    status: 'in_use',
    statusLabel: 'Használatban',
    specs: '250 LE · 2019',
    assigned: 'A-01',
    image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=640&q=80',
  },
  {
    id: 'case-ax',
    name: 'Case IH Axial-Flow 8250',
    status: 'available',
    statusLabel: 'Szabad',
    specs: '479 LE · 2021',
    image: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=640&q=80',
  },
  {
    id: 'fendt',
    name: 'Fendt 724 Vario',
    status: 'maintenance',
    statusLabel: 'Karbantartás',
    specs: '240 LE · 2018',
    alert: 'Szerviz 4 nap múlva',
    image: 'https://images.unsplash.com/photo-1574943320869-301af9e57796?w=640&q=80',
  },
  {
    id: 'nh-t7',
    name: 'New Holland T7.245',
    status: 'in_use',
    statusLabel: 'Használatban',
    specs: '245 LE · 2020',
    assigned: 'B-03',
    image: 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=640&q=80',
  },
  {
    id: 'claas',
    name: 'Claas Lexion 750',
    status: 'available',
    statusLabel: 'Szabad',
    specs: '490 LE · 2017',
    image: 'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=640&q=80',
  },
  {
    id: 'sprayer',
    name: 'Hardi Navigator 4000',
    status: 'in_use',
    statusLabel: 'Használatban',
    specs: 'Permetező · 2019',
    assigned: 'C-02',
    image: 'https://images.unsplash.com/photo-1574943320869-301af9e57796?w=640&q=80',
  },
]

export const FLEET_STATS = {
  totalValue: '$2,1M',
  valueTrend: '+3%',
  fuelL: '14 200 L',
  fuelTrend: '−2%',
  alerts: 2,
  alertSample: 'Fendt 724 — szerviz 4 nap múlva',
}

export const UTILIZATION_BARS = [
  { name: 'JD 6R', hours: 22 },
  { name: 'Case IH', hours: 18 },
  { name: 'Fendt', hours: 5 },
  { name: 'NH T7', hours: 15 },
]

export type CalendarOp = {
  id: string
  title: string
  type: 'sowing' | 'fertilizing' | 'irrigation' | 'harvesting' | 'pesticide'
  typeLabel: string
  fieldId: string
  crop: string
  dayIndex: number
  startCol: number
  endCol: number
  machinery: string
  statusNote?: string
}

export const OPERATION_FILTERS = [
  { key: 'sowing' as const, label: 'Vetés', color: '#3182ce', count: 2 },
  { key: 'fertilizing' as const, label: 'Trágyázás', color: '#38a169', count: 1 },
  { key: 'irrigation' as const, label: 'Öntözés', color: '#319795', count: 3 },
  { key: 'harvesting' as const, label: 'Aratás', color: '#805ad5', count: 2 },
  { key: 'pesticide' as const, label: 'Növényvédő', color: '#dd6b20', count: 1 },
]

export const CALENDAR_OPS: CalendarOp[] = [
  {
    id: 'op1',
    title: 'Vetés — B-03',
    type: 'sowing',
    typeLabel: 'Vetés',
    fieldId: 'B-03',
    crop: 'Kukorica',
    dayIndex: 1,
    startCol: 2,
    endCol: 5,
    machinery: 'Traktor JD-001',
  },
  {
    id: 'op2',
    title: 'Trágyázás — A-01',
    type: 'fertilizing',
    typeLabel: 'Trágyázás',
    fieldId: 'A-01',
    crop: 'Búza',
    dayIndex: 2,
    startCol: 1,
    endCol: 4,
    machinery: 'Szóró SF-002',
  },
  {
    id: 'op3',
    title: 'Öntözés — C-02',
    type: 'irrigation',
    typeLabel: 'Öntözés',
    fieldId: 'C-02',
    crop: 'Árpa',
    dayIndex: 3,
    startCol: 3,
    endCol: 6,
    machinery: 'Szivattyú IP-003',
    statusNote: 'Folyamatban',
  },
  {
    id: 'op4',
    title: 'Aratás — D-04',
    type: 'harvesting',
    typeLabel: 'Aratás',
    fieldId: 'D-04',
    crop: 'Kukorica',
    dayIndex: 4,
    startCol: 5,
    endCol: 8,
    machinery: 'Kombájn CX-104',
    statusNote: 'Ütemezve',
  },
]

export const UPCOMING_OPS = [
  { title: 'Trágyázás — A-01', meta: '[Magas, okt. 24., 07:00]', priority: 'high' as const },
  { title: 'Vetés — E-01', meta: '[Normál, okt. 26., 09:30]', priority: 'med' as const },
  { title: 'Öntözés — C-02', meta: '[Alacsony, okt. 27., 06:00]', priority: 'low' as const },
]

export const FIELD_DETAIL_A01 = {
  id: 'A-01',
  name: 'A-01',
  sizeHa: 45,
  crop: 'Őszi búza',
  status: 'Aktív',
  owner: 'Zöldvölgy major',
  seasonTitle: '2024 őszi búza',
  planting: '2023. okt. 18.',
  harvest: '2024. júl. 20.',
  yieldEst: '7,2 t/ha',
  growth: 'Készülődés (Zadoks 25)',
  soil: 'Agyagos vályog (pH 6,8)',
  lastSample: '2024. márc. 10.',
  weatherNote: 'Csapadék 12 mm (utolsó 7 nap)',
  soilNote: 'Megjegyzés: nitrogén kijuttatás tervezve jövő héten.',
  history: [
    { year: '2023', crop: 'Kukorica', note: 'Aratás: 2023 okt.' },
    { year: '2022', crop: 'Árpa', note: 'Aratás: 2022 aug.' },
    { year: '2021', crop: 'Búza', note: 'Aratás: 2021 júl.' },
  ],
  operations: [
    {
      date: '2024. márc. 22.',
      type: 'Talajminta',
      machine: 'John Deere 8370R',
      operator: 'Kiss Márk',
      notes: 'Folyékony N kijuttatás',
    },
    {
      date: '2024. márc. 10.',
      type: 'Művelés',
      machine: 'Fendt 724',
      operator: 'Nagy Péter',
      notes: 'Apró barázda',
    },
    {
      date: '2023. okt. 18.',
      type: 'Vetés',
      machine: 'Horsch Focus',
      operator: 'Kiss Márk',
      notes: 'Őszi búza, 180 kg/ha',
    },
  ],
}
