import {
  BeachProp,
  Building,
  CityId,
  CityTheme,
  DistrictZone,
  JumpRamp,
  PalmTree,
  Store,
  TrafficLight,
  Vec2,
} from './types';

// Expanded Open-World Map (4800 x 3600) with Hospital, Food Store, Traffic Lights & Bigger Skyline!
export const WORLD_WIDTH = 4800;
export const WORLD_HEIGHT = 3600;

export const BOARDWALK_X = 3660;
export const BEACH_START_X = 3716;
export const SHORE_X = 4000;
export const PIER_RECT = { x: 3920, y: 2120, w: 500, h: 126 };

export const V_ROADS = [420, 1080, 1740, 2400, 3060, 3540];
export const H_ROADS = [420, 1080, 1740, 2400, 3060];
export const ROAD_WIDTH = 132;

export const RESPAWN_GARAGE_POS: Vec2 = { x: 750, y: 720 };
export const HOSPITAL_DOOR_POS: Vec2 = { x: 1410, y: 2042 };
export const HOSPITAL_AMBULANCE_BAY: Vec2 = { x: 1410, y: 2110 };
export const FOOD_STORE_POS: Vec2 = { x: 2730, y: 1420 };
export const PLAYER_SPAWN_POS: Vec2 = { x: 3540, y: 1410 };
export const MARINA_BOAT_SPAWN: Vec2 = { x: 4480, y: 2180 };

export const CITY_THEMES: Record<CityId, CityTheme> = {
  vice: {
    id: 'vice',
    name: 'Vice City',
    tagline: 'Pastel Art Deco boulevards, turquoise surf & sunset palm avenues.',
    groundColor: '#3C5447',
    sidewalkColor: '#D8D1C7',
    roadColor: '#2B2B33',
    shoreColor: '#E7C58E',
    waterShallow: '#4EE1D2',
    waterMid: '#1FB6BA',
    waterDeep: '#09435E',
    parkColor: '#4B8258',
    accent: '#FF6B57',
    windowColor: '#FFE8A3',
    skySunsetTint: 'rgba(255, 118, 82, 0.14)',
    districts: ['Ocean Strip', 'Coral Marina', 'North Respray', 'Burger Square', 'Medical District', 'Bayfront Towers'],
  },
  singapore: {
    id: 'singapore',
    name: 'Singapore',
    tagline: 'Emerald garden towers, illuminated Marina Bay skyline & harbor cruises.',
    groundColor: '#2F4D3F',
    sidewalkColor: '#CBD5E1',
    roadColor: '#1E242E',
    shoreColor: '#94A3B8',
    waterShallow: '#22D3EE',
    waterMid: '#0E7490',
    waterDeep: '#082F49',
    parkColor: '#15803D',
    accent: '#2BC4B5',
    windowColor: '#7DD3FC',
    skySunsetTint: 'rgba(43, 196, 181, 0.11)',
    districts: ['Marina Quay', 'Sentosa Pier', 'Orchard North', 'Hawker Plaza', 'General Hospital', 'Raffles Towers'],
  },
  newyork: {
    id: 'newyork',
    name: 'New York',
    tagline: 'Towering glass skyscrapers, yellow cabs, Central Park & lit avenue nights.',
    groundColor: '#333842',
    sidewalkColor: '#BFC4CC',
    roadColor: '#202229',
    shoreColor: '#7A818D',
    waterShallow: '#3B6F8C',
    waterMid: '#1E4660',
    waterDeep: '#0F2436',
    parkColor: '#3E6E47',
    accent: '#FACC15',
    windowColor: '#FDE68A',
    skySunsetTint: 'rgba(250, 204, 21, 0.08)',
    taxiOnly: true,
    districts: ['5th Avenue', 'Brooklyn Pier', 'Harlem Garage', 'Times Diner', 'Metro Hospital', 'Midtown Steel'],
  },
  america: {
    id: 'america',
    name: 'America',
    tagline: 'Sun-baked interstate avenues, canyon coast, muscle V8s & neon diners.',
    groundColor: '#6E5A44',
    sidewalkColor: '#DDD3C2',
    roadColor: '#28262B',
    shoreColor: '#D9BC8A',
    waterShallow: '#38BDF8',
    waterMid: '#0284C7',
    waterDeep: '#0C4A6E',
    parkColor: '#5B7D48',
    accent: '#F59E0B',
    windowColor: '#FED7AA',
    skySunsetTint: 'rgba(245, 158, 11, 0.13)',
    districts: ['Interstate East', 'West Pier', 'Route 66 Shop', 'Burger Plaza', 'County Hospital', 'Liberty Towers'],
  },
};

export const DISTRICTS: DistrictZone[] = [
  { name: '0', x: 3100, y: 0, w: 1700, h: 1950 },
  { name: '1', x: 3100, y: 1950, w: 1700, h: 1650 },
  { name: '2', x: 0, y: 0, w: 1200, h: 1100 },
  { name: '3', x: 2300, y: 950, w: 850, h: 900 },
  { name: '4', x: 1080, y: 1740, w: 1250, h: 720 },
  { name: '5', x: 0, y: 1100, w: 2300, h: 2500 },
];

export function getDistrictAt(x: number, y: number, cityId: CityId = 'vice'): string {
  const names = CITY_THEMES[cityId].districts;
  for (const d of DISTRICTS) {
    if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) {
      return names[Number(d.name)] || names[0];
    }
  }
  return CITY_THEMES[cityId].name;
}

export function isOnPier(x: number, y: number): boolean {
  return x >= PIER_RECT.x && x <= PIER_RECT.x + PIER_RECT.w && y >= PIER_RECT.y && y <= PIER_RECT.y + PIER_RECT.h;
}

export function getShoreXAt(y: number): number {
  return SHORE_X + Math.sin(y * 0.0024) * 34 + Math.cos(y * 0.0053) * 14;
}

export function isWaterAt(x: number, y: number): boolean {
  if (isOnPier(x, y)) return false;
  return x > getShoreXAt(y);
}

// Traffic light intersections (every interior major intersection!)
export const TRAFFIC_LIGHTS: TrafficLight[] = (() => {
  const list: TrafficLight[] = [];
  let idx = 0;
  for (const vx of V_ROADS) {
    for (const hy of H_ROADS) {
      list.push({
        x: vx,
        y: hy,
        phaseOffset: (idx % 3) * 4.2,
        stateNS: 'green',
        stateEW: 'red',
      });
      idx++;
    }
  }
  return list;
})();

// 4 Enterable Robbable Stores + 1 Enterable Food Store (Bavon Burger & Grill)!
export const STORES: Store[] = [
  {
    id: 'store_food',
    name: 'Bavon Burger & Grill',
    kind: 'food',
    x: 2610,
    y: 1200,
    w: 240,
    h: 195,
    doorX: 2730,
    doorY: 1412,
    cashValue: 0,
    floorColor: '#FBF2E4',
    accentColor: '#F97316',
    robProgress: 0,
    robCooldown: 0,
    robbed: false,
  },
  {
    id: 'store_mart',
    name: 'SunMart 24/7',
    kind: 'mart',
    x: 3300,
    y: 1205,
    w: 130,
    h: 190,
    doorX: 3448,
    doorY: 1305,
    cashValue: 950,
    floorColor: '#EFECE6',
    accentColor: '#10B981',
    robProgress: 0,
    robCooldown: 0,
    robbed: false,
  },
  {
    id: 'store_jewel',
    name: 'Ocean Jewelers',
    kind: 'jewel',
    x: 3290,
    y: 765,
    w: 140,
    h: 185,
    doorX: 3448,
    doorY: 860,
    cashValue: 2200,
    floorColor: '#F5EBF0',
    accentColor: '#EC4899',
    robProgress: 0,
    robCooldown: 0,
    robbed: false,
  },
  {
    id: 'store_pawn',
    name: 'Palm Pawn',
    kind: 'pawn',
    x: 1200,
    y: 765,
    w: 170,
    h: 185,
    doorX: 1285,
    doorY: 968,
    cashValue: 1350,
    floorColor: '#EBE4D8',
    accentColor: '#F59E0B',
    robProgress: 0,
    robCooldown: 0,
    robbed: false,
  },
  {
    id: 'store_liquor',
    name: 'Coral Liquor',
    kind: 'liquor',
    x: 760,
    y: 1435,
    w: 200,
    h: 180,
    doorX: 978,
    doorY: 1525,
    cashValue: 1100,
    floorColor: '#EDE6DF',
    accentColor: '#FF5A4E',
    robProgress: 0,
    robCooldown: 0,
    robbed: false,
  },
];

// Tall office buildings (tallOffice: true) + City General Hospital + Bavon Burger & Grill!
export const BUILDINGS: Building[] = [
  // Row 0: North blocks
  { id: 'n1', x: 540, y: 110, w: 210, h: 185, height: 42, style: 'villa', baseColor: '#F3DFD0', roofColor: '#E5CCB8', accentColor: '#E07A5F' },
  { id: 'n2', x: 785, y: 110, w: 175, h: 185, height: 36, style: 'artdeco', baseColor: '#DCEFE9', roofColor: '#C2DFD7', accentColor: '#2A9D8F', label: 'MOTEL' },
  { id: 'n3', x: 1205, y: 110, w: 220, h: 185, height: 92, style: 'highrise', baseColor: '#253549', roofColor: '#172230', accentColor: '#4ECDC4', hasHelipad: true, tallOffice: true, label: 'TOWER' },
  { id: 'n4', x: 1465, y: 110, w: 165, h: 185, height: 40, style: 'artdeco', baseColor: '#FFE1D6', roofColor: '#F5C4B4', accentColor: '#FF6B57', label: 'SOL' },
  { id: 'n5', x: 1865, y: 110, w: 185, h: 185, height: 108, style: 'highrise', baseColor: '#1B283A', roofColor: '#101824', accentColor: '#38BDF8', tallOffice: true, label: 'NEXUS' },
  { id: 'n6', x: 2085, y: 110, w: 195, h: 185, height: 84, style: 'highrise', baseColor: '#28364A', roofColor: '#182230', accentColor: '#F59E0B', hasHelipad: true, tallOffice: true },
  { id: 'n7', x: 2530, y: 110, w: 210, h: 185, height: 50, style: 'artdeco', baseColor: '#F9E8C6', roofColor: '#EAD2A3', accentColor: '#F59E0B', hasPool: true, label: 'CARLTON' },
  { id: 'n8', x: 2775, y: 110, w: 185, h: 185, height: 96, style: 'highrise', baseColor: '#223142', roofColor: '#15202C', accentColor: '#2EC4B6', tallOffice: true, label: 'SKYLINE' },
  { id: 'n9', x: 3180, y: 110, w: 225, h: 185, height: 54, style: 'artdeco', baseColor: '#CDEAE5', roofColor: '#B2DAD2', accentColor: '#2EC4B6', label: 'BEACH' },

  // Row 1
  { id: 'w1', x: 120, y: 540, w: 180, h: 185, height: 112, style: 'highrise', baseColor: '#1F2C3D', roofColor: '#131C28', accentColor: '#38BDF8', hasHelipad: true, tallOffice: true },
  { id: 'w2', x: 120, y: 760, w: 180, h: 190, height: 96, style: 'highrise', baseColor: '#2C3D52', roofColor: '#1B2836', accentColor: '#4CD6C8', tallOffice: true },
  { id: 'gar1', x: 550, y: 540, w: 220, h: 155, height: 32, style: 'garage', baseColor: '#E8E3DC', roofColor: '#2E3440', accentColor: '#F59E0B', label: 'RESPRAY', isGarage: true },
  { id: 'b1_2', x: 810, y: 540, w: 150, h: 165, height: 34, style: 'cafe', baseColor: '#F9E7D2', roofColor: '#E8CDB0', accentColor: '#E76F51', label: 'DINER' },
  { id: 'b1_3', x: 555, y: 775, w: 165, h: 175, height: 42, style: 'artdeco', baseColor: '#D6E8F0', roofColor: '#BBD6E2', accentColor: '#3A86FF', hasPool: true },
  { id: 'b1_4', x: 760, y: 775, w: 200, h: 175, height: 38, style: 'villa', baseColor: '#F2DAC9', roofColor: '#DFC0AA', accentColor: '#FF6B57' },

  { id: 'b2_1', x: 1200, y: 545, w: 215, h: 175, height: 95, style: 'highrise', baseColor: '#243447', roofColor: '#172330', accentColor: '#FF7B6B', hasPool: true, tallOffice: true },
  { id: 'b2_2', x: 1455, y: 545, w: 165, h: 175, height: 44, style: 'artdeco', baseColor: '#FFE2D8', roofColor: '#F2C7B9', accentColor: '#FF5A4E', label: 'STARLITE' },
  { id: 'b2_3', x: 1200, y: 765, w: 170, h: 185, height: 42, style: 'artdeco', baseColor: '#D8F1E9', roofColor: '#BBDED3', accentColor: '#F59E0B', label: 'PAWN', storeId: 'store_pawn' },
  { id: 'b2_4', x: 1410, y: 765, w: 210, h: 185, height: 90, style: 'highrise', baseColor: '#223142', roofColor: '#15202C', accentColor: '#F7B93E', hasHelipad: true, tallOffice: true },

  // Expanded Midtown skyscraper district (x: 1860..2280)
  { id: 'm1', x: 1865, y: 545, w: 195, h: 185, height: 132, style: 'highrise', baseColor: '#172233', roofColor: '#0E1520', accentColor: '#38BDF8', hasHelipad: true, tallOffice: true, label: 'BANK' },
  { id: 'm2', x: 2095, y: 545, w: 185, h: 185, height: 118, style: 'highrise', baseColor: '#243247', roofColor: '#161F2D', accentColor: '#F4A261', tallOffice: true },
  { id: 'm3', x: 1865, y: 765, w: 205, h: 185, height: 102, style: 'highrise', baseColor: '#1F2D3E', roofColor: '#131D29', accentColor: '#2BC4B5', tallOffice: true, label: 'TECH' },
  { id: 'm4', x: 2105, y: 765, w: 175, h: 185, height: 46, style: 'artdeco', baseColor: '#FBE5E1', roofColor: '#EBC8C2', accentColor: '#FF5E7E', hasPool: true, label: 'PLAZA' },

  // Ocean strip Row 1
  { id: 'os0', x: 2530, y: 545, w: 210, h: 185, height: 86, style: 'highrise', baseColor: '#223142', roofColor: '#15202C', accentColor: '#FDE047', tallOffice: true },
  { id: 'os0b', x: 2775, y: 545, w: 185, h: 185, height: 48, style: 'artdeco', baseColor: '#CFECE8', roofColor: '#B3DBD6', accentColor: '#1BB5A6', label: 'TIDES' },
  { id: 'os1', x: 3165, y: 545, w: 135, h: 185, height: 46, style: 'artdeco', baseColor: '#FBE5E1', roofColor: '#EBC8C2', accentColor: '#FF5E7E', label: 'COLONY', hasPool: true },
  { id: 'os2', x: 3325, y: 545, w: 115, h: 185, height: 50, style: 'artdeco', baseColor: '#CFECE8', roofColor: '#B3DBD6', accentColor: '#1BB5A6', label: 'SURF' },
  { id: 'os3', x: 3165, y: 765, w: 105, h: 185, height: 42, style: 'artdeco', baseColor: '#FFF0C9', roofColor: '#EED89F', accentColor: '#F59E0B', label: 'PALM' },
  { id: 'os4', x: 3290, y: 765, w: 140, h: 185, height: 48, style: 'artdeco', baseColor: '#FFE0E9', roofColor: '#F0C0CE', accentColor: '#EC4899', hasPool: true, label: 'JEWEL', storeId: 'store_jewel' },

  // Row 2: Tall Downtown + BAVON BURGER & GRILL Food Store!
  { id: 'bh1', x: 120, y: 1205, w: 180, h: 185, height: 128, style: 'highrise', baseColor: '#182230', roofColor: '#0E1520', accentColor: '#38BDF8', hasHelipad: true, tallOffice: true, label: 'CORP' },
  { id: 'bh2', x: 120, y: 1425, w: 180, h: 190, height: 112, style: 'highrise', baseColor: '#233245', roofColor: '#15202E', accentColor: '#F4A261', tallOffice: true },
  { id: 'bh3', x: 545, y: 1205, w: 205, h: 190, height: 102, style: 'highrise', baseColor: '#1E2D3D', roofColor: '#121D29', accentColor: '#2EC4B6', hasPool: true, tallOffice: true },
  { id: 'bh4', x: 785, y: 1205, w: 175, h: 190, height: 64, style: 'highrise', baseColor: '#2D3C4E', roofColor: '#1D2936', accentColor: '#F59E0B', label: 'APEX', tallOffice: true },
  { id: 'bh5', x: 545, y: 1435, w: 180, h: 180, height: 92, style: 'highrise', baseColor: '#2D3A49', roofColor: '#1C2530', accentColor: '#FF6B57', tallOffice: true },
  { id: 'bh6', x: 760, y: 1435, w: 200, h: 180, height: 42, style: 'cafe', baseColor: '#EFE4D6', roofColor: '#DBCBB6', accentColor: '#FF5A4E', label: 'LIQUOR', storeId: 'store_liquor' },

  { id: 'plz_k1', x: 1195, y: 1195, w: 86, h: 66, height: 22, style: 'cafe', baseColor: '#FFF3E6', roofColor: '#E9D2B8', accentColor: '#2BC4B5', label: 'CAFE' },
  { id: 'plz_k2', x: 1545, y: 1560, w: 86, h: 66, height: 22, style: 'cafe', baseColor: '#FFE5DE', roofColor: '#EAC0B6', accentColor: '#FF5A4E', label: 'JUICE' },

  // Food Store Block (center-east hub!)
  { id: 'food_b', x: 2610, y: 1200, w: 240, h: 195, height: 34, style: 'cafe', baseColor: '#FFF7ED', roofColor: '#EA580C', accentColor: '#F97316', label: 'BURGER', isFood: true, storeId: 'store_food' },
  { id: 'fd_twr', x: 2530, y: 1455, w: 185, h: 165, height: 94, style: 'highrise', baseColor: '#233144', roofColor: '#161F2D', accentColor: '#FDE047', tallOffice: true },
  { id: 'fd_twr2', x: 2745, y: 1455, w: 195, h: 165, height: 48, style: 'artdeco', baseColor: '#D2EDE7', roofColor: '#B3DBD2', accentColor: '#1DA899', hasPool: true },

  // SunMart Ocean Strip Block
  { id: 'os5', x: 3165, y: 1205, w: 115, h: 190, height: 48, style: 'artdeco', baseColor: '#D2EDE7', roofColor: '#B3DBD2', accentColor: '#1DA899', label: 'CARDOZO', hasPool: true },
  { id: 'os6', x: 3300, y: 1205, w: 130, h: 190, height: 52, style: 'artdeco', baseColor: '#FFE6DC', roofColor: '#F0C7B8', accentColor: '#10B981', label: 'SUNMART', storeId: 'store_mart' },
  { id: 'os7', x: 3165, y: 1430, w: 115, h: 185, height: 44, style: 'artdeco', baseColor: '#FBEBC9', roofColor: '#E7D1A2', accentColor: '#F59E0B', label: 'LESLIE' },
  { id: 'os8', x: 3300, y: 1430, w: 130, h: 185, height: 46, style: 'artdeco', baseColor: '#DFECF8', roofColor: '#BED5EC', accentColor: '#3B82F6', label: 'MARLIN' },

  // Row 3: CITY GENERAL HOSPITAL + South Highrises!
  { id: 'hosp_main', x: 1205, y: 1855, w: 410, h: 170, height: 74, style: 'highrise', baseColor: '#F8FAFC', roofColor: '#E2E8F0', accentColor: '#EF4444', hasHelipad: true, isHospital: true, label: 'HOSPITAL' },
  { id: 's1', x: 120, y: 1865, w: 180, h: 280, height: 102, style: 'highrise', baseColor: '#222F40', roofColor: '#151E2A', accentColor: '#4ECDC4', hasPool: true, tallOffice: true },
  { id: 's2', x: 545, y: 1865, w: 195, h: 175, height: 38, style: 'villa', baseColor: '#F5E6D3', roofColor: '#DECAB0', accentColor: '#E07A5F' },
  { id: 's3', x: 775, y: 1865, w: 185, h: 270, height: 82, style: 'highrise', baseColor: '#273A4A', roofColor: '#1A2733', accentColor: '#2A9D8F', hasPool: true, label: 'BAYSIDE', tallOffice: true },
  { id: 's4', x: 1865, y: 1865, w: 205, h: 275, height: 96, style: 'highrise', baseColor: '#263342', roofColor: '#18212C', accentColor: '#FF7B6B', tallOffice: true, label: 'MED PLZ' },
  { id: 's5', x: 2105, y: 1865, w: 175, h: 275, height: 42, style: 'artdeco', baseColor: '#FFF1D6', roofColor: '#EAD4A8', accentColor: '#F59E0B', label: 'PALM' },
  { id: 's6', x: 2530, y: 1865, w: 220, h: 260, height: 110, style: 'highrise', baseColor: '#1E2D3D', roofColor: '#121D29', accentColor: '#38BDF8', tallOffice: true },
  { id: 's7', x: 2785, y: 1865, w: 185, h: 260, height: 40, style: 'artdeco', baseColor: '#FDE8E8', roofColor: '#F5C4C4', accentColor: '#EC4899', hasPool: true },
  { id: 's8', x: 3165, y: 1865, w: 265, h: 195, height: 38, style: 'cafe', baseColor: '#F8EBE1', roofColor: '#E2CEBE', accentColor: '#2BC4B5', label: 'MARINA CLUB', hasPool: true },

  // Row 4: Southern Expanded District (y: 2530..2940)
  { id: 'fs0', x: 545, y: 2535, w: 210, h: 165, height: 36, style: 'villa', baseColor: '#FCEEE4', roofColor: '#E7D1C2', accentColor: '#FF6B57', hasPool: true },
  { id: 'fs1', x: 1205, y: 2535, w: 210, h: 165, height: 92, style: 'highrise', baseColor: '#223142', roofColor: '#15202C', accentColor: '#FDE047', tallOffice: true },
  { id: 'fs2', x: 1450, y: 2535, w: 190, h: 165, height: 38, style: 'villa', baseColor: '#E2F3EF', roofColor: '#C4DFD9', accentColor: '#2A9D8F', hasPool: true },
  { id: 'fs3', x: 1865, y: 2535, w: 225, h: 165, height: 108, style: 'highrise', baseColor: '#1E293B', roofColor: '#0F172A', accentColor: '#38BDF8', tallOffice: true, hasHelipad: true, label: 'ARENA' },
  { id: 'fs4', x: 2530, y: 2535, w: 210, h: 165, height: 36, style: 'villa', baseColor: '#FFF2CC', roofColor: '#EAD7A2', accentColor: '#F59E0B', hasPool: true },
  { id: 'fs5', x: 3165, y: 2535, w: 215, h: 165, height: 84, style: 'highrise', baseColor: '#263342', roofColor: '#18212C', accentColor: '#FF5A4E', tallOffice: true },

  // Far South waterfront estates
  { id: 'fsw1', x: 545, y: 3180, w: 240, h: 170, height: 34, style: 'villa', baseColor: '#FCEEE4', roofColor: '#E7D1C2', accentColor: '#FF6B57', hasPool: true },
  { id: 'fsw2', x: 1205, y: 3180, w: 240, h: 170, height: 34, style: 'villa', baseColor: '#E2F3EF', roofColor: '#C4DFD9', accentColor: '#2A9D8F', hasPool: true },
  { id: 'fsw3', x: 2530, y: 3180, w: 240, h: 170, height: 34, style: 'villa', baseColor: '#FFF2CC', roofColor: '#EAD7A2', accentColor: '#F59E0B', hasPool: true },

  // Lifeguard towers along East Beach
  { id: 'lg1', x: 3820, y: 740, w: 50, h: 50, height: 18, style: 'lifeguard', baseColor: '#FF6B57', roofColor: '#FFF7ED', accentColor: '#2BC4B5' },
  { id: 'lg2', x: 3840, y: 1520, w: 50, h: 50, height: 18, style: 'lifeguard', baseColor: '#2BC4B5', roofColor: '#FFF7ED', accentColor: '#FF6B57' },
  { id: 'lg3', x: 3810, y: 2480, w: 50, h: 50, height: 18, style: 'lifeguard', baseColor: '#F7B93E', roofColor: '#FFF7ED', accentColor: '#264653' },
  { id: 'lg4', x: 3825, y: 3100, w: 50, h: 50, height: 18, style: 'lifeguard', baseColor: '#FF6B57', roofColor: '#FFF7ED', accentColor: '#FDE047' },
];

export const JUMP_RAMPS: JumpRamp[] = [
  { id: 'r1', x: 3630, y: 1095, w: 80, h: 54, dirX: 1, dirY: 0 },
  { id: 'r2', x: 3505, y: 690, w: 68, h: 78, dirX: 0, dirY: -1 },
  { id: 'r3', x: 1410, y: 1320, w: 84, h: 64, dirX: 1, dirY: 0 },
  { id: 'r4', x: 1046, y: 1995, w: 68, h: 82, dirX: 0, dirY: -1 },
  { id: 'r5', x: 2370, y: 2680, w: 86, h: 58, dirX: 1, dirY: 0 },
  { id: 'r6', x: 3810, y: 1900, w: 86, h: 58, dirX: 0.7, dirY: -0.7 },
];

export const PALM_TREES: PalmTree[] = (() => {
  const list: PalmTree[] = [];
  for (let y = 260; y <= 3320; y += 145) {
    if (H_ROADS.some((hy) => Math.abs(hy - y) < 95)) continue;
    list.push({ x: 3640, y, size: 28 + (y % 7), phase: y * 0.013, fronds: 7 });
  }
  for (let y = 320; y <= 3240; y += 230) {
    list.push({ x: 3735 + ((y * 17) % 35), y, size: 30 + (y % 8), phase: y * 0.02, fronds: 8 });
  }
  const cx = 1410;
  const cy = 1410;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.25;
    list.push({ x: cx + Math.cos(a) * 165, y: cy + Math.sin(a) * 165, size: 27 + (i % 3) * 4, phase: i * 0.9, fronds: 7 });
  }
  for (let x = 580; x <= 3380; x += 280) {
    if (V_ROADS.some((vx) => Math.abs(vx - x) < 95)) continue;
    list.push({ x, y: 185, size: 25, phase: x * 0.011, fronds: 6 });
    list.push({ x, y: 3320, size: 25, phase: x * 0.017, fronds: 6 });
  }
  list.push({ x: 3745, y: 2090, size: 30, phase: 1.2, fronds: 8 });
  list.push({ x: 3745, y: 2290, size: 30, phase: 2.5, fronds: 8 });
  return list;
})();

export const BEACH_PROPS: BeachProp[] = (() => {
  const props: BeachProp[] = [];
  props.push({ kind: 'fountain', x: 1410, y: 1410, angle: 0, color: '#45D0C1', w: 94, h: 94 });
  props.push({ kind: 'court', x: 3845, y: 1080, angle: 0, color: '#F59E0B', w: 90, h: 160 });

  const umbrellaColors = ['#FF6B57', '#2BC4B5', '#F7B93E', '#FF8FAB', '#3B82F6', '#FAF6F0'];
  let idx = 0;
  for (let y = 260; y <= 3280; y += 98) {
    if (y > 960 && y < 1200) continue;
    if (y > 2050 && y < 2320) continue;
    const sx = getShoreXAt(y);
    const ux = 3805 + ((idx * 37) % 110);
    if (ux < sx - 42) {
      props.push({ kind: 'umbrella', x: ux, y, angle: idx * 0.7, color: umbrellaColors[idx % umbrellaColors.length] });
      props.push({ kind: 'towel', x: ux + 18, y: y + 12, angle: 0.15, color: umbrellaColors[(idx + 2) % umbrellaColors.length] });
      props.push({ kind: 'chair', x: ux - 14, y: y + 10, angle: -0.1, color: '#FAF6F0' });
    }
    idx++;
  }

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    props.push({ kind: 'bush', x: 1410 + Math.cos(a) * 195, y: 1410 + Math.sin(a) * 195, angle: 0, color: '#2E6F40' });
  }
  for (let y = 300; y <= 3240; y += 210) {
    if (H_ROADS.some((hy) => Math.abs(hy - y) < 88)) continue;
    props.push({ kind: 'bench', x: BOARDWALK_X + 12, y, angle: Math.PI / 2, color: '#9D6E48' });
    props.push({ kind: 'bush', x: 3628, y: y + 52, angle: 0, color: '#2C7A4B' });
  }

  for (const hy of H_ROADS) {
    for (let x = 280; x <= 3580; x += 260) {
      if (V_ROADS.some((vx) => Math.abs(vx - x) < 100)) continue;
      props.push({ kind: 'lamp', x, y: hy - ROAD_WIDTH / 2 - 14, angle: 0, color: '#FFE8B6' });
      props.push({ kind: 'lamp', x, y: hy + ROAD_WIDTH / 2 + 14, angle: 0, color: '#FFE8B6' });
    }
  }
  for (let y = 260; y <= 3260; y += 260) {
    if (H_ROADS.some((hy) => Math.abs(hy - y) < 100)) continue;
    props.push({ kind: 'lamp', x: 3540 + ROAD_WIDTH / 2 + 14, y, angle: 0, color: '#FFE8B6' });
  }

  return props;
})();

export const PARKED_CAR_SPOTS: Array<{
  x: number;
  y: number;
  angle: number;
  kind: 'coupe' | 'cabrio' | 'muscle' | 'suv' | 'taxi' | 'boat';
  isExotic?: boolean;
  locked?: boolean;
}> = [
  { x: 3578, y: 1356, angle: -Math.PI / 2, kind: 'coupe', isExotic: true, locked: false },
  { x: 3578, y: 1495, angle: -Math.PI / 2, kind: 'cabrio', isExotic: true, locked: true },
  { x: 3578, y: 840, angle: -Math.PI / 2, kind: 'muscle', isExotic: true, locked: true },
  { x: 2660, y: 1425, angle: 0, kind: 'cabrio', isExotic: true, locked: false },
  { x: 2790, y: 1425, angle: 0, kind: 'suv', locked: false },
  { x: 3420, y: 515, angle: 0, kind: 'coupe', isExotic: true, locked: true },
  { x: 3460, y: 1840, angle: Math.PI / 2, kind: 'suv', locked: false },
  { x: 3420, y: 2040, angle: 0, kind: 'taxi', locked: false },
  { x: 1340, y: 2085, angle: 0, kind: 'taxi', locked: false },
  { x: 350, y: 1380, angle: -Math.PI / 2, kind: 'coupe', isExotic: true, locked: true },
  { x: 1180, y: 1360, angle: -Math.PI / 2, kind: 'muscle', locked: false },
  { x: 660, y: 720, angle: 0, kind: 'suv', locked: false },
  { x: 4140, y: 2050, angle: 0, kind: 'boat', isExotic: true, locked: false },
  { x: 4320, y: 2300, angle: -Math.PI * 0.12, kind: 'boat', isExotic: true, locked: false },
];

export const POLICE_PATROL_ROUTES: Array<{ x: number; y: number; dirX: number; dirY: number }> = [
  { x: 3510, y: 920, dirX: 0, dirY: 1 },
  { x: 2400, y: 1420, dirX: 0, dirY: 1 },
  { x: 1080, y: 660, dirX: 0, dirY: 1 },
  { x: 1560, y: 420, dirX: -1, dirY: 0 },
  { x: 640, y: 1740, dirX: 1, dirY: 0 },
  { x: 1880, y: 2400, dirX: -1, dirY: 0 },
  { x: 3060, y: 2660, dirX: 0, dirY: -1 },
  { x: 2100, y: 3060, dirX: 1, dirY: 0 },
];

export const SWIMMER_SPOTS: Vec2[] = [
  { x: 4110, y: 580 },
  { x: 4150, y: 760 },
  { x: 4090, y: 940 },
  { x: 4170, y: 1140 },
  { x: 4110, y: 1360 },
  { x: 4165, y: 1560 },
  { x: 4120, y: 1780 },
  { x: 4195, y: 1960 },
  { x: 4115, y: 2480 },
  { x: 4185, y: 2740 },
  { x: 4135, y: 2980 },
  { x: 4170, y: 3180 },
];

export const MISSION_WAYPOINTS: Vec2[] = [
  { x: 3540, y: 420 },
  { x: 3060, y: 420 },
  { x: 2400, y: 420 },
  { x: 1740, y: 420 },
  { x: 1080, y: 420 },
  { x: 420, y: 420 },
  { x: 420, y: 1080 },
  { x: 1080, y: 1080 },
  { x: 1740, y: 1080 },
  { x: 2400, y: 1080 },
  { x: 3060, y: 1080 },
  { x: 3540, y: 1080 },
  { x: 3540, y: 1740 },
  { x: 3060, y: 1740 },
  { x: 2400, y: 1740 },
  { x: 1740, y: 1740 },
  { x: 1080, y: 1740 },
  { x: 420, y: 1740 },
  { x: 420, y: 2400 },
  { x: 1740, y: 2400 },
  { x: 2400, y: 2400 },
  { x: 3540, y: 2400 },
  { x: 3060, y: 3060 },
  { x: 1740, y: 3060 },
];
