export type GameMode = 'TITLE' | 'LOADING' | 'PLAYING' | 'PAUSED' | 'WASTED' | 'BUSTED' | 'GARAGE';

export type PlayMode = 'missions' | 'freeroam';

export type GraphicsQuality = 'low' | 'middle' | 'ultra';

export type CityId = 'vice' | 'singapore' | 'newyork' | 'america';

export type WeaponId = 'fists' | 'pistol' | 'smg' | 'shotgun' | 'rifle';

export type CharacterId = 'bavon' | 'nova' | 'rook' | 'sunny';

export type VehicleKind = 'coupe' | 'muscle' | 'cabrio' | 'suv' | 'sedan' | 'police' | 'ambulance' | 'taxi' | 'boat';

export type RadioStationId = 'SOL' | 'PALM' | 'HEAT' | 'OFF';

export type TimeMode = 'CYCLE' | 'DAY' | 'SUNSET' | 'DUSK' | 'NIGHT';

export type OrientationMode = 'auto' | 'landscape' | 'portrait';

export type ControlsMode = 'auto' | 'touch' | 'pc';

export interface Vec2 {
  x: number;
  y: number;
}

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  damage: number;
  fireRate: number;
  range: number;
  pellets: number;
  spread: number;
  bulletSpeed: number;
  color: string;
  accent: string;
}

export const WEAPON_SPECS: Record<WeaponId, WeaponSpec> = {
  fists: {
    id: 'fists',
    name: 'Fists',
    damage: 24,
    fireRate: 0.32,
    range: 42,
    pellets: 1,
    spread: 0,
    bulletSpeed: 0,
    color: '#FDE047',
    accent: '#F59E0B',
  },
  pistol: {
    id: 'pistol',
    name: '9mm Pistol',
    damage: 28,
    fireRate: 0.24,
    range: 440,
    pellets: 1,
    spread: 0.04,
    bulletSpeed: 900,
    color: '#FFE066',
    accent: '#E2E8F0',
  },
  smg: {
    id: 'smg',
    name: 'Micro SMG',
    damage: 16,
    fireRate: 0.1,
    range: 390,
    pellets: 1,
    spread: 0.11,
    bulletSpeed: 860,
    color: '#FDBA74',
    accent: '#38BDF8',
  },
  shotgun: {
    id: 'shotgun',
    name: 'Pump Shotgun',
    damage: 15,
    fireRate: 0.62,
    range: 270,
    pellets: 5,
    spread: 0.28,
    bulletSpeed: 760,
    color: '#FF7B6B',
    accent: '#FF5A4E',
  },
  rifle: {
    id: 'rifle',
    name: 'Carbine Rifle',
    damage: 32,
    fireRate: 0.14,
    range: 540,
    pellets: 1,
    spread: 0.03,
    bulletSpeed: 1080,
    color: '#A7F3D0',
    accent: '#34D399',
  },
};

export interface CharacterSpec {
  id: CharacterId;
  name: string;
  role: string;
  jacketColor: string;
  shirtColor: string;
  skinColor: string;
  hairColor: string;
  speedBonus: number;
  armorBonus: number;
}

export const CHARACTER_SPECS: CharacterSpec[] = [
  {
    id: 'bavon',
    name: 'Bavon',
    role: 'Balanced',
    jacketColor: '#FAF6F0',
    shirtColor: '#FF5A4E',
    skinColor: '#D99F72',
    hairColor: '#1F1410',
    speedBonus: 1.0,
    armorBonus: 0,
  },
  {
    id: 'nova',
    name: 'Nova',
    role: 'Fast Runner',
    jacketColor: '#0F766E',
    shirtColor: '#FDE047',
    skinColor: '#E5B28C',
    hairColor: '#2B161C',
    speedBonus: 1.15,
    armorBonus: 0,
  },
  {
    id: 'rook',
    name: 'Rook',
    role: 'Heavy Armor',
    jacketColor: '#1F2937',
    shirtColor: '#38BDF8',
    skinColor: '#A97142',
    hairColor: '#111111',
    speedBonus: 0.94,
    armorBonus: 40,
  },
  {
    id: 'sunny',
    name: 'Sunny',
    role: 'Street Pro',
    jacketColor: '#F59E0B',
    shirtColor: '#18181B',
    skinColor: '#F0C5A2',
    hairColor: '#6B4423',
    speedBonus: 1.08,
    armorBonus: 15,
  },
];

export interface VehicleSpec {
  kind: VehicleKind;
  name: string;
  length: number;
  width: number;
  maxSpeed: number;
  reverseSpeed: number;
  accel: number;
  turnRate: number;
  grip: number;
  maxHealth: number;
  defaultColors: string[];
  isBoat?: boolean;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  coupe: {
    kind: 'coupe',
    name: 'Veloce GT',
    length: 62,
    width: 30,
    maxSpeed: 540,
    reverseSpeed: 190,
    accel: 490,
    turnRate: 3.15,
    grip: 6.2,
    maxHealth: 150,
    defaultColors: ['#F6F1EA', '#FF5A4E', '#2BC4B5', '#F7B93E', '#1F2A38'],
  },
  cabrio: {
    kind: 'cabrio',
    name: 'Ocean Spyder',
    length: 60,
    width: 29,
    maxSpeed: 500,
    reverseSpeed: 185,
    accel: 450,
    turnRate: 3.3,
    grip: 6.0,
    maxHealth: 135,
    defaultColors: ['#FF7B6B', '#4CD6C8', '#FFF3D1', '#FF9F43', '#D94D7C'],
  },
  muscle: {
    kind: 'muscle',
    name: 'Solana V8',
    length: 64,
    width: 32,
    maxSpeed: 495,
    reverseSpeed: 180,
    accel: 520,
    turnRate: 2.85,
    grip: 4.5,
    maxHealth: 190,
    defaultColors: ['#E63946', '#F4A261', '#264653', '#E9C46A', '#1D3557'],
  },
  suv: {
    kind: 'suv',
    name: 'Bayside XL',
    length: 68,
    width: 34,
    maxSpeed: 410,
    reverseSpeed: 160,
    accel: 340,
    turnRate: 2.55,
    grip: 6.8,
    maxHealth: 260,
    defaultColors: ['#2C3542', '#EFECE6', '#5A6B5D', '#7C5E4E', '#3A4E6C'],
  },
  sedan: {
    kind: 'sedan',
    name: 'City Cruiser',
    length: 60,
    width: 29,
    maxSpeed: 390,
    reverseSpeed: 155,
    accel: 330,
    turnRate: 2.8,
    grip: 6.5,
    maxHealth: 150,
    defaultColors: ['#C7D3D9', '#E0B89E', '#8AB0AB', '#D5C7BC', '#58697B'],
  },
  taxi: {
    kind: 'taxi',
    name: 'Metro Cab',
    length: 60,
    width: 29,
    maxSpeed: 415,
    reverseSpeed: 160,
    accel: 365,
    turnRate: 2.95,
    grip: 6.4,
    maxHealth: 160,
    defaultColors: ['#FACC15'],
  },
  police: {
    kind: 'police',
    name: 'VCPD Interceptor',
    length: 64,
    width: 31,
    maxSpeed: 505,
    reverseSpeed: 185,
    accel: 465,
    turnRate: 3.1,
    grip: 6.4,
    maxHealth: 210,
    defaultColors: ['#18202D'],
  },
  ambulance: {
    kind: 'ambulance',
    name: 'EMS Rescue',
    length: 70,
    width: 35,
    maxSpeed: 440,
    reverseSpeed: 155,
    accel: 360,
    turnRate: 2.5,
    grip: 6.5,
    maxHealth: 280,
    defaultColors: ['#F8FAFC'],
  },
  boat: {
    kind: 'boat',
    name: 'Coral Scarab',
    length: 76,
    width: 32,
    maxSpeed: 470,
    reverseSpeed: 140,
    accel: 340,
    turnRate: 2.35,
    grip: 2.8,
    maxHealth: 200,
    defaultColors: ['#FAF6F0', '#FF6B57', '#29BFB1'],
    isBoat: true,
  },
};

export interface HijackState {
  vehicleId: string;
  phase: 'walking' | 'breaking' | 'opening' | 'pulling' | 'entering';
  timer: number;
  isLocked: boolean;
  hasDriver: boolean;
  doorSide: Vec2;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  vehicleId: string | null;
  walkCycle: number;
  fireCooldown: number;
  punchCooldown: number;
  punchAnim: number;
  jumpZ: number;
  jumpVz: number;
  slideTimer: number;
  crouching: boolean;
  tackledTimer: number;
  stunTimer: number;
  ammo: number;
  maxAmmo: number;
  invulnTimer: number;
  hitFlash: number;
  inWater: boolean;
  swimCycle: number;
  insideStoreId: string | null;
  hijack: HijackState | null;
  arrestProgress: number;
  weapon: WeaponId;
  underCarId: string | null;
  downed: boolean;
}

export interface Vehicle {
  id: string;
  kind: VehicleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  steer: number;
  color: string;
  accentColor: string;
  health: number;
  maxHealth: number;
  driver: 'none' | 'player' | 'traffic' | 'police' | 'ambulance';
  sirenPhase: number;
  laneDir?: Vec2;
  targetSpeed?: number;
  airZ: number;
  airVz: number;
  stuntStartPos?: Vec2;
  stuntAirTime: number;
  isExotic?: boolean;
  isMissionTarget?: boolean;
  locked: boolean;
  windowBroken: boolean;
  doorOpen: number;
  officerOut: boolean;
  pullOverShoutTimer: number;
  chaseTargetVehicleId?: string;
  rescueTargetPos?: Vec2;
  rescueTimer?: number;
  // Soft-body 4-corner crumple deformation (0..1)
  dentFL: number;
  dentFR: number;
  dentRL: number;
  dentRR: number;
  smokeTimer: number;
  destroyed: boolean;
  respawnTimer: number;
  damageFlash: number;
}

export interface Ped {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  role: 'civilian' | 'police' | 'rival' | 'swimmer' | 'clerk' | 'beachgoer' | 'medic';
  shirtColor: string;
  skinColor: string;
  hairColor: string;
  health: number;
  maxHealth: number;
  walkCycle: number;
  speed: number;
  state: 'walk' | 'flee' | 'chase' | 'shoot' | 'arrest' | 'tackle' | 'swim' | 'handsup' | 'stunned' | 'dead';
  stateTimer: number;
  fireCooldown: number;
  homeVehicleId?: string;
  hitFlash: number;
  isMissionTarget?: boolean;
  deathTimer: number;
  swimCenter?: Vec2;
  swimPhase?: number;
}

export interface SpeechBubble {
  id: number;
  x: number;
  y: number;
  followId?: string;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

export interface Store {
  id: string;
  name: string;
  kind: 'mart' | 'pawn' | 'liquor' | 'jewel' | 'food';
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
  cashValue: number;
  floorColor: string;
  accentColor: string;
  robProgress: number;
  robCooldown: number;
  robbed: boolean;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  owner: 'player' | 'enemy';
  damage: number;
  life: number;
  color: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'smoke' | 'spark' | 'ring' | 'dust' | 'wake' | 'fire' | 'cash' | 'confetti' | 'glass' | 'impact';
}

export interface TireMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
  width: number;
  color: string;
}

export interface Pickup {
  id: string;
  kind: 'cash' | 'health' | 'armor' | 'briefcase';
  x: number;
  y: number;
  value: number;
  bobPhase: number;
  collected: boolean;
  isMission?: boolean;
}

export type BuildingStyle = 'artdeco' | 'highrise' | 'villa' | 'garage' | 'lifeguard' | 'cafe';

export interface Building {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  height: number;
  style: BuildingStyle;
  baseColor: string;
  roofColor: string;
  accentColor: string;
  label?: string;
  hasPool?: boolean;
  hasHelipad?: boolean;
  isGarage?: boolean;
  isHospital?: boolean;
  isFood?: boolean;
  storeId?: string;
  tallOffice?: boolean;
  windowTint?: string;
}

export interface PalmTree {
  x: number;
  y: number;
  size: number;
  phase: number;
  fronds: number;
}

export interface BeachProp {
  kind: 'umbrella' | 'towel' | 'chair' | 'lamp' | 'fountain' | 'court' | 'bush' | 'bench' | 'cone';
  x: number;
  y: number;
  angle: number;
  color: string;
  w?: number;
  h?: number;
}

export interface JumpRamp {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dirX: number;
  dirY: number;
}

export interface DistrictZone {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CityTheme {
  id: CityId;
  name: string;
  tagline: string;
  groundColor: string;
  sidewalkColor: string;
  roadColor: string;
  shoreColor: string;
  waterShallow: string;
  waterMid: string;
  waterDeep: string;
  parkColor: string;
  accent: string;
  windowColor: string;
  skySunsetTint: string;
  taxiOnly?: boolean;
  districts: string[];
  heroImg?: string;
}

export type MissionKind = 'checkpoint_dash' | 'package_drop' | 'rival_takedown' | 'exotic_repo';

export interface Mission {
  id: number;
  kind: MissionKind;
  title: string;
  subtitle: string;
  reward: number;
  timeLeft: number;
  maxTime: number;
  step: number;
  totalSteps: number;
  target: Vec2;
  checkpoints?: Vec2[];
  stage?: 'pickup' | 'deliver' | 'eliminate' | 'race';
  vehicleId?: string;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
  fire: boolean;
  punch: boolean;
  joyActive: boolean;
  joyX: number;
  joyY: number;
  touchLeft: boolean;
  touchRight: boolean;
  touchGas: boolean;
  touchBrake: boolean;
  touchDrift: boolean;
  touchFire: boolean;
  touchPunch: boolean;
}

export interface SaveData {
  cash: number;
  bestCash: number;
  missionsCompleted: number;
  stuntsLanded: number;
  storesRobbed: number;
  maxWantedSurvived: number;
  upgrades: {
    engine: number;
    armor: number;
    weapon: number;
  };
  starterCar: 'coupe' | 'cabrio' | 'muscle';
  starterPaint: string;
  unlockedCars: string[];
  muted: boolean;
  voicesEnabled: boolean;
  softBodyCrash: boolean;
  radioStation: RadioStationId;
  timeMode: TimeMode;
  graphicsQuality: GraphicsQuality;
  playMode: PlayMode;
  cityId: CityId;
  characterId: CharacterId;
  orientationMode: OrientationMode;
  controlsMode: ControlsMode;
}

export interface HudSnapshot {
  mode: GameMode;
  playMode: PlayMode;
  cityId: CityId;
  cityName: string;
  characterId: CharacterId;
  weapon: WeaponId;
  graphicsQuality: GraphicsQuality;
  softBodyCrash: boolean;
  cash: number;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  wanted: number;
  wantedCooldown: number;
  arrestProgress: number;
  crouching: boolean;
  isTackled: boolean;
  inWater: boolean;
  inVehicle: boolean;
  isHijacking: boolean;
  hijackLabel: string;
  vehicleName: string;
  vehicleHealth: number;
  vehicleMaxHealth: number;
  vehicleIsBoat: boolean;
  speedMph: number;
  canEnterVehicle: boolean;
  nearbyVehicleName: string;
  nearbyVehicleLocked: boolean;
  canRobStore: boolean;
  nearStoreName: string;
  nearStoreEnter: boolean;
  insideStoreName: string | null;
  storeRobProgress: number;
  storeRobbed: boolean;
  ambulanceActive: boolean;
  emsState: EmsState;
  hospitalFade: number;
  nearbyFoodStore: boolean;
  friendCompanionName: string | null;
  remotePlayerCount: number;
  roomCode: string;
  connected: boolean;
  district: string;
  radioStation: RadioStationId;
  timeMode: TimeMode;
  timeLabel: string;
  muted: boolean;
  voicesEnabled: boolean;
  orientationMode: OrientationMode;
  controlsMode: ControlsMode;
  loadingProgress: number;
  loadingTip: string;
  mission: {
    title: string;
    subtitle: string;
    reward: number;
    timeLeft: number;
    progress: string;
    distance: number;
  } | null;
  toast: { id: number; text: string; accent?: string } | null;
  stuntBanner: { id: number; text: string; bonus: number } | null;
  wastedReason: string;
  stats: {
    missionsCompleted: number;
    stuntsLanded: number;
    storesRobbed: number;
    bestCash: number;
  };
}

export type EmsState =
  | 'none'
  | 'downed'
  | 'ambulance_arriving'
  | 'medic_stretcher'
  | 'loading'
  | 'driving_hospital'
  | 'fade_black'
  | 'waking_up';

export interface TrafficLight {
  x: number;
  y: number;
  phaseOffset: number;
  stateNS: 'green' | 'yellow' | 'red';
  stateEW: 'green' | 'yellow' | 'red';
}

export interface FriendContact {
  id: string;
  name: string;
  number: string;
  characterId: CharacterId;
  role: string;
  status: 'online' | 'in_city' | 'eating';
  isFriend: boolean;
  favoriteFood: string;
}

export interface ChatMessage {
  id: string;
  fromId: string;
  fromName: string;
  text: string;
  ts: number;
  self?: boolean;
  friendsOnly?: boolean;
}

export interface RemotePlayer {
  id: string;
  name: string;
  room: string;
  cityId: string;
  characterId: CharacterId;
  x: number;
  y: number;
  angle: number;
  vehicleKind: VehicleKind | null;
  vehicleColor: string;
  health: number;
  crouching: boolean;
  downed: boolean;
  inWater: boolean;
  updatedAt: number;
}

export const DEFAULT_FRIENDS: FriendContact[] = [
  { id: 'npc_nova', name: 'Nova', number: '555-0142', characterId: 'nova', role: 'Best Friend', status: 'online', isFriend: true, favoriteFood: 'Spicy Chicken Burger' },
  { id: 'npc_rook', name: 'Rook', number: '555-0198', characterId: 'rook', role: 'Crew Driver', status: 'in_city', isFriend: true, favoriteFood: 'Double Bacon Stack' },
  { id: 'npc_sunny', name: 'Sunny', number: '555-0177', characterId: 'sunny', role: 'Beach Buddy', status: 'online', isFriend: true, favoriteFood: 'Crispy Fries & Shake' },
];

export const FOOD_MENU = [
  { id: 'burger', name: 'Bavon Classic Burger', price: 18, heal: 45, desc: 'Juicy grilled patty + cheddar' },
  { id: 'combo', name: 'Double Combo Meal', price: 32, heal: 80, desc: 'Burger, loaded fries & soda' },
  { id: 'chicken', name: 'Spicy Wings Box', price: 24, heal: 55, desc: 'Crispy wings with dip' },
  { id: 'shake', name: 'Sunset Berry Shake', price: 12, heal: 28, desc: 'Cold thick berry shake' },
];
