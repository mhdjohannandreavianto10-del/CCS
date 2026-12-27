import { CharacterId, CityId, ControlsMode, GraphicsQuality, OrientationMode, PlayMode, SaveData, TimeMode } from './types';

const STORAGE_KEY = 'thief_bavon_save_v3';

export const PAINT_SWATCHES = [
  { name: 'Pearl White', hex: '#F6F1EA', cost: 0 },
  { name: 'Coral Sunset', hex: '#FF5A4E', cost: 500 },
  { name: 'Bayside Teal', hex: '#2BC4B5', cost: 750 },
  { name: 'Tangerine GT', hex: '#F59E0B', cost: 1000 },
  { name: 'Midnight Navy', hex: '#1E2A3D', cost: 1200 },
  { name: 'Flamingo Rose', hex: '#EC4899', cost: 1500 },
];

export const DEFAULT_SAVE: SaveData = {
  cash: 1500,
  bestCash: 1500,
  missionsCompleted: 0,
  stuntsLanded: 0,
  storesRobbed: 0,
  maxWantedSurvived: 0,
  upgrades: {
    engine: 0,
    armor: 0,
    weapon: 0,
  },
  starterCar: 'coupe',
  starterPaint: '#F6F1EA',
  unlockedCars: ['coupe', 'cabrio'],
  muted: false,
  voicesEnabled: true,
  softBodyCrash: true,
  radioStation: 'SOL',
  timeMode: 'CYCLE',
  graphicsQuality: 'ultra',
  playMode: 'freeroam',
  cityId: 'vice',
  characterId: 'bavon',
  orientationMode: 'auto',
  controlsMode: 'auto',
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem('just_us_released_save_v2');
    if (!raw) return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_SAVE.upgrades } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const gfx: GraphicsQuality =
      parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'middle' || parsed.graphicsQuality === 'ultra'
        ? parsed.graphicsQuality
        : 'ultra';
    const pm: PlayMode = parsed.playMode === 'missions' || parsed.playMode === 'freeroam' ? parsed.playMode : 'freeroam';
    const cityId: CityId =
      parsed.cityId === 'singapore' || parsed.cityId === 'newyork' || parsed.cityId === 'america' ? parsed.cityId : 'vice';
    const characterId: CharacterId =
      parsed.characterId === 'nova' || parsed.characterId === 'rook' || parsed.characterId === 'sunny' ? parsed.characterId : 'bavon';
    const timeMode: TimeMode =
      parsed.timeMode === 'DAY' || parsed.timeMode === 'SUNSET' || parsed.timeMode === 'DUSK' || parsed.timeMode === 'NIGHT'
        ? parsed.timeMode
        : 'CYCLE';
    const orientationMode: OrientationMode =
      parsed.orientationMode === 'landscape' || parsed.orientationMode === 'portrait' ? parsed.orientationMode : 'auto';
    const controlsMode: ControlsMode =
      parsed.controlsMode === 'touch' || parsed.controlsMode === 'pc' ? parsed.controlsMode : 'auto';

    return {
      cash: typeof parsed.cash === 'number' && Number.isFinite(parsed.cash) ? Math.max(0, Math.floor(parsed.cash)) : DEFAULT_SAVE.cash,
      bestCash: typeof parsed.bestCash === 'number' && Number.isFinite(parsed.bestCash) ? Math.max(0, Math.floor(parsed.bestCash)) : DEFAULT_SAVE.bestCash,
      missionsCompleted: typeof parsed.missionsCompleted === 'number' ? Math.max(0, Math.floor(parsed.missionsCompleted)) : 0,
      stuntsLanded: typeof parsed.stuntsLanded === 'number' ? Math.max(0, Math.floor(parsed.stuntsLanded)) : 0,
      storesRobbed: typeof parsed.storesRobbed === 'number' ? Math.max(0, Math.floor(parsed.storesRobbed)) : 0,
      maxWantedSurvived: typeof parsed.maxWantedSurvived === 'number' ? Math.max(0, Math.floor(parsed.maxWantedSurvived)) : 0,
      upgrades: {
        engine: Math.min(3, Math.max(0, Math.floor(parsed.upgrades?.engine ?? 0))),
        armor: Math.min(3, Math.max(0, Math.floor(parsed.upgrades?.armor ?? 0))),
        weapon: Math.min(3, Math.max(0, Math.floor(parsed.upgrades?.weapon ?? 0))),
      },
      starterCar: parsed.starterCar === 'cabrio' || parsed.starterCar === 'muscle' ? parsed.starterCar : 'coupe',
      starterPaint: typeof parsed.starterPaint === 'string' ? parsed.starterPaint : DEFAULT_SAVE.starterPaint,
      unlockedCars: Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0 ? parsed.unlockedCars : ['coupe', 'cabrio'],
      muted: Boolean(parsed.muted),
      voicesEnabled: parsed.voicesEnabled !== false,
      softBodyCrash: parsed.softBodyCrash !== false,
      radioStation: parsed.radioStation === 'PALM' || parsed.radioStation === 'HEAT' || parsed.radioStation === 'OFF' ? parsed.radioStation : 'SOL',
      timeMode,
      graphicsQuality: gfx,
      playMode: pm,
      cityId,
      characterId,
      orientationMode,
      controlsMode,
    };
  } catch {
    return { ...DEFAULT_SAVE, upgrades: { ...DEFAULT_SAVE.upgrades } };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
