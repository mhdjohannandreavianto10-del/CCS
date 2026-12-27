import { SoundEngine, VoicePersona } from './audio';
import {
  BEACH_PROPS,
  BEACH_START_X,
  BOARDWALK_X,
  BUILDINGS,
  CITY_THEMES,
  FOOD_STORE_POS,
  getDistrictAt,
  getShoreXAt,
  H_ROADS,
  HOSPITAL_AMBULANCE_BAY,
  HOSPITAL_DOOR_POS,
  isOnPier,
  isWaterAt,
  JUMP_RAMPS,
  MARINA_BOAT_SPAWN,
  MISSION_WAYPOINTS,
  PALM_TREES,
  PARKED_CAR_SPOTS,
  PIER_RECT,
  PLAYER_SPAWN_POS,
  POLICE_PATROL_ROUTES,
  RESPAWN_GARAGE_POS,
  ROAD_WIDTH,
  SHORE_X,
  STORES,
  SWIMMER_SPOTS,
  TRAFFIC_LIGHTS,
  V_ROADS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './map';
import { MultiplayerClient } from './multiplayer';
import { loadSaveData, PAINT_SWATCHES, persistSaveData } from './storage';
import {
  Building,
  CHARACTER_SPECS,
  CharacterId,
  ChatMessage,
  CityId,
  ControlsMode,
  EmsState,
  FloatingText,
  FOOD_MENU,
  FriendContact,
  GameMode,
  GraphicsQuality,
  HudSnapshot,
  InputState,
  Mission,
  OrientationMode,
  Particle,
  Ped,
  Pickup,
  Player,
  PlayMode,
  Projectile,
  RadioStationId,
  RemotePlayer,
  SaveData,
  SpeechBubble,
  Store,
  TimeMode,
  TireMark,
  TrafficLight,
  Vec2,
  VEHICLE_SPECS,
  Vehicle,
  VehicleKind,
  WEAPON_SPECS,
  WeaponId,
} from './types';

const WEAPON_ORDER: WeaponId[] = ['fists', 'pistol', 'smg', 'shotgun', 'rifle'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function rectCirclePush(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): Vec2 | null {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return null;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const push = r - d;
    return { x: (dx / d) * push, y: (dy / d) * push };
  }
  const left = cx - rx;
  const right = rx + rw - cx;
  const top = cy - ry;
  const bottom = ry + rh - cy;
  const m = Math.min(left, right, top, bottom);
  if (m === left) return { x: -(left + r), y: 0 };
  if (m === right) return { x: right + r, y: 0 };
  if (m === top) return { x: 0, y: -(top + r) };
  return { x: 0, y: bottom + r };
}

const PED_SHIRTS = ['#FF6B57', '#2BC4B5', '#F7B93E', '#FFFFFF', '#FF8FAB', '#3B82F6', '#10B981', '#F59E0B', '#A855F7', '#FB7185', '#14B8A6'];
const PED_SKINS = ['#F4C7A1', '#E3A97C', '#C68658', '#8D5524', '#F8D6BA'];
const PED_HAIR = ['#1C1917', '#442D1C', '#8C6239', '#D6B16A', '#3B2820'];
const SWIMSUIT_COLORS = ['#FF5A4E', '#06B6D4', '#FACC15', '#EC4899', '#10B981', '#F97316'];

const BUMP_LINES = ['Watch it, bro!', 'Whoa, chill!', 'Hey, easy!', 'My bad, man!'];
const CAR_HIT_LINES = ['911! A car just hit him!', 'Call an ambulance right now!', 'Whoa! Someone get EMS!'];
const ROBBERY_LINES = ['911! Store robbery!', 'Help! Robbing the register!', 'Call 911!'];
const PULL_OVER_LINES = ['Pull over immediately!', 'Stop the vehicle!', 'VCPD! Pull over now!'];

const LOADING_TIPS = [
  'Welcome To Thief Bavon — walk into any green STORE doorway to rob it!',
  'Switch cities anytime: Vice City, Singapore, New York, or America.',
  'Use the Weapon Wheel to swap between Fists, Pistol, SMG, Shotgun & Rifle.',
  'When traffic hits you, police chase that driver and EMS dispatches an ambulance.',
];

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private sound = new SoundEngine();

  private rafId: number | null = null;
  private lastTs = 0;
  private hudTimer = 0;
  private worldTime = 0;
  private timeOfDay = 0.65; // 0..1 continuous cycle

  private mode: GameMode = 'TITLE';
  private save: SaveData;

  private loadingProgress = 0;
  private loadingTip = LOADING_TIPS[0];
  private loadingTargetPlayMode: PlayMode = 'freeroam';

  private camX = PLAYER_SPAWN_POS.x - 100;
  private camY = PLAYER_SPAWN_POS.y;
  private camZoom = 1;
  private shake = 0;

  private player!: Player;
  private vehicles: Vehicle[] = [];
  private peds: Ped[] = [];
  private stores: Store[] = [];
  private projectiles: Projectile[] = [];
  private particles: Particle[] = [];
  private tireMarks: TireMark[] = [];
  private pickups: Pickup[] = [];
  private floatingTexts: FloatingText[] = [];
  private speechBubbles: SpeechBubble[] = [];

  private wanted = 0;
  private wantedHeat = 0;
  private wantedEscapeTimer = 0;
  private lastSeenByPoliceTimer = 0;
  private policeSpawnTimer = 0;
  private resprayCooldown = 0;
  private storeExitLockTimer = 0;

  // Traffic lights
  private trafficLights: TrafficLight[] = TRAFFIC_LIGHTS.map((tl) => ({ ...tl }));

  // Full EMS Rescue sequence: fall -> ambulance -> medic w/ stretcher -> load -> hospital -> fade black -> spawn outside doors
  private emsState: EmsState = 'none';
  private emsTimer = 0;
  private emsAmbulanceId: string | null = null;
  private emsMedicPos: Vec2 = { x: 0, y: 0 };
  private emsMedicAngle = 0;
  private emsStretcherPos: Vec2 = { x: 0, y: 0 };
  private hospitalFade = 0;

  // Friend hangout companion (called via phone!)
  private friendCompanion: {
    id: string;
    name: string;
    characterId: CharacterId;
    x: number;
    y: number;
    angle: number;
    walkCycle: number;
    targetFood: boolean;
    chatTimer: number;
  } | null = null;

  // Real WebSocket Multiplayer client
  private mp: MultiplayerClient | null = null;
  private remotePlayers: RemotePlayer[] = [];
  private mpConnected = false;
  private mpRoom = 'BAVON1';
  private mpSendTimer = 0;
  private onChatCallback?: (msg: ChatMessage) => void;
  private onPeersCallback?: (peers: RemotePlayer[]) => void;
  private onInviteCallback?: (fromName: string, activity: string) => void;
  private onTogglePhoneCallback?: () => void;
  private onOpenWeaponWheelCallback?: () => void;

  // PC aiming + combo + footstep + ambient seagulls
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseActive = false;
  private mouseRightHeld = false;
  private punchCombo = 0;
  private punchComboTimer = 0;
  private stepSoundTimer = 0;
  private seagulls: Array<{ x: number; y: number; vx: number; vy: number; phase: number }> = [
    { x: 3820, y: 1200, vx: 38, vy: 22, phase: 0 },
    { x: 4050, y: 1650, vx: -28, vy: 34, phase: 1.7 },
    { x: 4220, y: 2050, vx: 30, vy: -26, phase: 3.1 },
    { x: 3940, y: 2450, vx: -36, vy: -20, phase: 4.5 },
    { x: 4320, y: 980, vx: -24, vy: 29, phase: 2.3 },
  ];

  private mission: Mission | null = null;
  private missionSeq = 1;
  private nextMissionCooldown = 0;

  private currentDistrict = 'Ocean Strip';
  private toast: { id: number; text: string; accent?: string; timer: number } | null = null;
  private stuntBanner: { id: number; text: string; bonus: number; timer: number } | null = null;
  private toastSeq = 1;
  private idSeq = 1;
  private wastedReason = 'Wasted';

  private input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    drift: false,
    fire: false,
    punch: false,
    joyActive: false,
    joyX: 0,
    joyY: 0,
    touchLeft: false,
    touchRight: false,
    touchGas: false,
    touchBrake: false,
    touchDrift: false,
    touchFire: false,
    touchPunch: false,
  };

  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private resizeHandler: () => void;
  private pointerMoveHandler: (e: PointerEvent) => void;
  private pointerDownHandler: (e: PointerEvent) => void;
  private pointerUpHandler: (e: PointerEvent) => void;
  private contextMenuHandler: (e: MouseEvent) => void;
  private viewW = 1280;
  private viewH = 720;
  private renderScale = 1;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D context');
    this.ctx = context;
    this.onHudUpdate = onHudUpdate;
    this.save = loadSaveData();
    this.sound.setMuted(this.save.muted);
    this.sound.setVoicesEnabled(this.save.voicesEnabled);
    this.sound.setRadioStation(this.save.radioStation);

    this.initWorld();

    this.resizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.resizeHandler);
    this.handleResize();

    this.keyDownHandler = (e) => this.handleKey(e, true);
    this.keyUpHandler = (e) => this.handleKey(e, false);
    this.pointerMoveHandler = (e) => {
      if (e.pointerType === 'mouse') {
        const rect = this.canvas.getBoundingClientRect();
        this.mouseScreenX = e.clientX - rect.left;
        this.mouseScreenY = e.clientY - rect.top;
        this.mouseActive = true;
      }
    };
    this.pointerDownHandler = (e) => {
      if (e.pointerType !== 'mouse' || this.mode !== 'PLAYING') return;
      this.sound.unlock();
      const rect = this.canvas.getBoundingClientRect();
      this.mouseScreenX = e.clientX - rect.left;
      this.mouseScreenY = e.clientY - rect.top;
      this.mouseActive = true;
      if (e.button === 0) {
        // Left Click: Punch (or rob store when inside!)
        this.triggerPunch();
      } else if (e.button === 2) {
        // Right Click: Aim toward cursor & fire weapon!
        this.mouseRightHeld = true;
        this.aimAtMouse();
        if (this.player.weapon !== 'fists') this.tryFire();
      }
    };
    this.pointerUpHandler = (e) => {
      if (e.button === 2) this.mouseRightHeld = false;
    };
    this.contextMenuHandler = (e) => {
      e.preventDefault();
    };
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    this.canvas.addEventListener('pointermove', this.pointerMoveHandler);
    this.canvas.addEventListener('pointerdown', this.pointerDownHandler);
    window.addEventListener('pointerup', this.pointerUpHandler);
    this.canvas.addEventListener('contextmenu', this.contextMenuHandler);

    this.mp = new MultiplayerClient({
      onStatus: (connected, room) => {
        this.mpConnected = connected;
        this.mpRoom = room;
        this.pushHudSnapshot();
      },
      onPeersChange: (peers) => {
        this.remotePlayers = peers;
        this.onPeersCallback?.(peers);
        this.pushHudSnapshot();
      },
      onChat: (msg) => {
        if (!msg.self) {
          const peer = this.remotePlayers.find((p) => p.id === msg.fromId);
          if (peer) this.addSpeechBubble(peer.x, peer.y - 28, msg.text, '#7DD3FC');
          this.showToast(`${msg.fromName}: ${msg.text}`, '#7DD3FC');
        }
        this.onChatCallback?.(msg);
      },
      onInvite: (fromName, activity) => {
        this.showToast(`${fromName} invited you for ${activity}!`, '#FDE047');
        this.onInviteCallback?.(fromName, activity);
      },
    });

    this.pushHudSnapshot();
    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  setMultiplayerCallbacks(cbs: {
    onChat?: (msg: ChatMessage) => void;
    onPeers?: (peers: RemotePlayer[]) => void;
    onInvite?: (fromName: string, activity: string) => void;
    onTogglePhone?: () => void;
    onOpenWeaponWheel?: () => void;
  }): void {
    this.onChatCallback = cbs.onChat;
    this.onPeersCallback = cbs.onPeers;
    this.onInviteCallback = cbs.onInvite;
    this.onTogglePhoneCallback = cbs.onTogglePhone;
    this.onOpenWeaponWheelCallback = cbs.onOpenWeaponWheel;
  }

  joinMultiplayerRoom(roomCode: string, displayName?: string): void {
    const charSpec = CHARACTER_SPECS.find((c) => c.id === this.save.characterId) || CHARACTER_SPECS[0];
    this.mp?.connect(roomCode, displayName || charSpec.name, this.save.characterId, this.save.cityId);
    this.showToast(`Joining room ${roomCode.toUpperCase()}...`, '#4CD6C8');
  }

  leaveMultiplayerRoom(): void {
    this.mp?.disconnect();
    this.remotePlayers = [];
    this.showToast('Left multiplayer room', '#CBD5E1');
    this.pushHudSnapshot();
  }

  sendFriendChat(text: string): void {
    this.mp?.sendChat(text);
  }

  sendFriendFoodInvite(): void {
    this.mp?.sendInvite('food at Bavon Burger');
  }

  buyFood(itemId: string): boolean {
    const item = FOOD_MENU.find((f) => f.id === itemId);
    if (!item) return false;
    if (this.save.cash < item.price) {
      this.showToast('Not enough cash!', '#F87171');
      return false;
    }
    this.save.cash -= item.price;
    persistSaveData(this.save);
    this.player.health = Math.min(this.player.maxHealth, this.player.health + item.heal);
    this.sound.playPickup();
    this.spawnFloatingText(this.player.x, this.player.y - 26, `+${item.heal} HP`, '#4ADE80', 1.2);
    if (this.friendCompanion) {
      this.addSpeechBubble(this.player.insideStoreId ? 42 : this.friendCompanion.x, this.player.insideStoreId ? 90 : this.friendCompanion.y - 24, `Yum! Best ${item.name}!`, '#FDE047');
      this.showToast(`Ate ${item.name} with ${this.friendCompanion.name}!`, '#4ADE80');
    } else {
      this.showToast(`Ate ${item.name} · +${item.heal} HP`, '#4ADE80');
    }
    this.pushHudSnapshot();
    return true;
  }

  summonFriend(friend: FriendContact, forFood: boolean): void {
    this.friendCompanion = {
      id: friend.id,
      name: friend.name,
      characterId: friend.characterId,
      x: this.player.insideStoreId ? 42 : this.player.x + 54,
      y: this.player.insideStoreId ? 105 : this.player.y + 18,
      angle: Math.PI,
      walkCycle: 0,
      targetFood: forFood,
      chatTimer: 3,
    };
    this.sound.playPickup();
    if (forFood) {
      this.showToast(`${friend.name} joined! Head to Bavon Burger!`, '#FDE047');
      this.addSpeechBubble(this.friendCompanion.x, this.friendCompanion.y - 24, `Let's grab ${friend.favoriteFood}!`, '#FDE047');
    } else {
      this.showToast(`${friend.name} is hanging out with you!`, '#4CD6C8');
      this.addSpeechBubble(this.friendCompanion.x, this.friendCompanion.y - 24, `On my way, bro!`, '#4CD6C8');
    }
    this.pushHudSnapshot();
  }

  dismissFriend(): void {
    this.friendCompanion = null;
    this.pushHudSnapshot();
  }

  getFoodStorePos(): Vec2 {
    return FOOD_STORE_POS;
  }

  setMinimapCanvas(el: HTMLCanvasElement | null): void {
    this.minimapCanvas = el;
  }

  getSaveData(): SaveData {
    return { ...this.save, upgrades: { ...this.save.upgrades }, unlockedCars: [...this.save.unlockedCars] };
  }

  private getTargetRenderScale(): number {
    if (this.save.graphicsQuality === 'low') return 0.42;
    if (this.save.graphicsQuality === 'middle') return 0.68;
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  private handleResize(): void {
    this.renderScale = this.getTargetRenderScale();
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.max(160, Math.round(this.viewW * this.renderScale));
    this.canvas.height = Math.max(120, Math.round(this.viewH * this.renderScale));
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;
    this.canvas.style.imageRendering = this.save.graphicsQuality === 'low' ? 'pixelated' : 'auto';
  }

  private handleKey(e: KeyboardEvent, down: boolean): void {
    // Ignore typing inside input/textarea elements (e.g. Phone chat / Goggle search / room code)
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    if (down) this.sound.unlock();

    if (code === 'KeyW' || code === 'ArrowUp') this.input.up = down;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.down = down;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = down;
    if (code === 'Space' && this.player?.vehicleId) this.input.drift = down;

    if (down && this.mode === 'PLAYING') {
      if (code === 'KeyE') this.triggerContextAction();
      if (code === 'KeyF') this.cycleWeapon();
      if (code === 'KeyQ') this.onOpenWeaponWheelCallback?.();
      if (code === 'Space') {
        if (!this.player.vehicleId) this.triggerJump();
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        if (!this.player.vehicleId) this.triggerSlide();
      }
      if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') this.toggleCrouch();
      if (code === 'KeyH') this.honkHorn();
      if (code === 'Tab' || code === 'KeyM') this.onTogglePhoneCallback?.();
      if (code === 'KeyR') this.cycleRadio();
      if (code === 'Escape' || code === 'KeyP') this.pause();
      if (code === 'Digit1') this.setWeapon('fists');
      if (code === 'Digit2') this.setWeapon('pistol');
      if (code === 'Digit3') this.setWeapon('smg');
      if (code === 'Digit4') this.setWeapon('shotgun');
      if (code === 'Digit5') this.setWeapon('rifle');
    } else if (down && this.mode === 'PAUSED' && (code === 'Escape' || code === 'KeyP')) {
      this.resume();
    }
  }

  private getMouseWorldPos(): Vec2 {
    return {
      x: this.camX + (this.mouseScreenX - this.viewW / 2) / this.camZoom,
      y: this.camY + (this.mouseScreenY - this.viewH / 2) / this.camZoom,
    };
  }

  private aimAtMouse(): void {
    if (!this.mouseActive || this.player.vehicleId) return;
    const mw = this.getMouseWorldPos();
    this.player.angle = Math.atan2(mw.y - this.player.y, mw.x - this.player.x);
  }

  cycleWeapon(): void {
    this.sound.unlock();
    const idx = WEAPON_ORDER.indexOf(this.player.weapon);
    const next = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
    this.setWeapon(next);
  }

  honkHorn(): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING' || !this.player.vehicleId) return;
    this.sound.playHorn();
    this.spawnBurst(this.player.x, this.player.y, '#FDE047', 6, 'ring');
    let scared = 0;
    for (const p of this.peds) {
      if (p.state === 'dead' || p.role === 'police' || p.role === 'swimmer') continue;
      if (dist(p.x, p.y, this.player.x, this.player.y) < 175) {
        p.state = 'flee';
        p.stateTimer = 2.8;
        if (scared === 0) this.say(p, 'Whoa! Watch the horn!', 'civilian');
        scared++;
      }
    }
  }

  setOrientationMode(mode: OrientationMode): void {
    this.save.orientationMode = mode;
    persistSaveData(this.save);
    this.showToast(`Screen: ${mode.charAt(0).toUpperCase() + mode.slice(1)}`, '#38BDF8');
    this.pushHudSnapshot();
  }

  setControlsMode(mode: ControlsMode): void {
    this.save.controlsMode = mode;
    persistSaveData(this.save);
    this.showToast(`Controls: ${mode === 'pc' ? 'PC Keyboard & Mouse' : mode === 'touch' ? 'Mobile Touch' : 'Auto'}`, '#4CD6C8');
    this.pushHudSnapshot();
  }

  // --- External Controls ---
  startGame(playMode?: PlayMode, cityId?: CityId): void {
    this.sound.unlock();
    if (playMode) this.save.playMode = playMode;
    if (cityId) this.save.cityId = cityId;
    persistSaveData(this.save);
    this.loadingTargetPlayMode = this.save.playMode;
    this.loadingProgress = 0;
    this.loadingTip = LOADING_TIPS[Math.floor(Math.random() * LOADING_TIPS.length)];
    this.mode = 'LOADING';
    this.pushHudSnapshot();
  }

  private finishLoading(): void {
    this.resetSession();
    this.mode = 'PLAYING';
    const cityName = CITY_THEMES[this.save.cityId].name;
    this.showToast(`Welcome To Thief Bavon · ${cityName}`, '#F7B93E');
    if (this.loadingTargetPlayMode === 'missions') {
      this.startNextMission();
    } else {
      this.mission = null;
    }
    this.pushHudSnapshot();
  }

  setCity(cityId: CityId): void {
    this.save.cityId = cityId;
    persistSaveData(this.save);
    if (this.mode === 'PLAYING') {
      this.startGame(this.save.playMode, cityId);
    } else {
      this.initWorld();
      this.pushHudSnapshot();
    }
  }

  setCharacter(charId: CharacterId): void {
    this.save.characterId = charId;
    persistSaveData(this.save);
    const spec = CHARACTER_SPECS.find((c) => c.id === charId) || CHARACTER_SPECS[0];
    this.player.maxArmor = 50 + this.save.upgrades.armor * 35 + spec.armorBonus;
    this.player.armor = Math.max(this.player.armor, spec.armorBonus);
    this.showToast(`Character: ${spec.name}`, '#4CD6C8');
    this.pushHudSnapshot();
  }

  setWeapon(weapon: WeaponId): void {
    this.sound.unlock();
    this.player.weapon = weapon;
    this.showToast(WEAPON_SPECS[weapon].name, WEAPON_SPECS[weapon].accent);
    this.pushHudSnapshot();
  }

  setPlayMode(pm: PlayMode): void {
    this.save.playMode = pm;
    persistSaveData(this.save);
    if (pm === 'freeroam') {
      this.mission = null;
      this.showToast('Sandbox Free Roam', '#4CD6C8');
    } else if (this.mode === 'PLAYING' || this.mode === 'PAUSED') {
      this.startNextMission();
    }
    this.pushHudSnapshot();
  }

  setGraphicsQuality(q: GraphicsQuality): void {
    this.save.graphicsQuality = q;
    persistSaveData(this.save);
    this.handleResize();
    this.showToast(`Graphics: ${q.toUpperCase()}`, '#F7B93E');
    this.pushHudSnapshot();
  }

  toggleSoftBodyCrash(): void {
    this.save.softBodyCrash = !this.save.softBodyCrash;
    persistSaveData(this.save);
    this.showToast(this.save.softBodyCrash ? 'Soft-Body Crashes On' : 'Soft-Body Crashes Off', '#4CD6C8');
    this.pushHudSnapshot();
  }

  toggleVoices(): void {
    this.sound.unlock();
    this.save.voicesEnabled = !this.save.voicesEnabled;
    this.sound.setVoicesEnabled(this.save.voicesEnabled);
    persistSaveData(this.save);
    this.showToast(this.save.voicesEnabled ? 'NPC Sound Effects On' : 'NPC Sound Effects Off', '#4CD6C8');
    this.pushHudSnapshot();
  }

  pause(): void {
    if (this.mode === 'PLAYING') {
      this.mode = 'PAUSED';
      this.pushHudSnapshot();
    }
  }

  resume(): void {
    if (this.mode === 'PAUSED') {
      this.mode = 'PLAYING';
      this.pushHudSnapshot();
    }
  }

  openGarage(): void {
    this.sound.unlock();
    this.mode = 'GARAGE';
    this.pushHudSnapshot();
  }

  closeGarage(): void {
    this.mode = 'TITLE';
    this.pushHudSnapshot();
  }

  returnToTitle(): void {
    this.mode = 'TITLE';
    this.mission = null;
    this.wanted = 0;
    this.wantedHeat = 0;
    this.player.insideStoreId = null;
    this.pushHudSnapshot();
  }

  toggleMute(): void {
    this.sound.unlock();
    this.save.muted = !this.save.muted;
    this.sound.setMuted(this.save.muted);
    persistSaveData(this.save);
    this.pushHudSnapshot();
  }

  cycleRadio(): void {
    this.sound.unlock();
    const order: RadioStationId[] = ['SOL', 'PALM', 'HEAT', 'OFF'];
    const idx = order.indexOf(this.save.radioStation);
    this.save.radioStation = order[(idx + 1) % order.length];
    this.sound.setRadioStation(this.save.radioStation);
    const labelMap: Record<RadioStationId, string> = {
      SOL: 'SOL 104.5 · Sunset Synth',
      PALM: 'PALM FM · Coastal Chill',
      HEAT: 'HEAT 98 · Night Bass',
      OFF: 'Radio Off',
    };
    this.showToast(labelMap[this.save.radioStation], '#4CD6C8');
    persistSaveData(this.save);
    this.pushHudSnapshot();
  }

  cycleTimeMode(): void {
    const order: TimeMode[] = ['CYCLE', 'DAY', 'SUNSET', 'DUSK', 'NIGHT'];
    const idx = order.indexOf(this.save.timeMode);
    this.save.timeMode = order[(idx + 1) % order.length];
    this.showToast(`Sky: ${this.save.timeMode.charAt(0) + this.save.timeMode.slice(1).toLowerCase()}`, '#F7B93E');
    persistSaveData(this.save);
    this.pushHudSnapshot();
  }

  setJoystick(active: boolean, x: number, y: number): void {
    this.sound.unlock();
    this.input.joyActive = active;
    this.input.joyX = clamp(x, -1, 1);
    this.input.joyY = clamp(y, -1, 1);
  }

  setTouchButton(name: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'fire' | 'punch', pressed: boolean): void {
    if (pressed) this.sound.unlock();
    if (name === 'left') this.input.touchLeft = pressed;
    if (name === 'right') this.input.touchRight = pressed;
    if (name === 'gas') this.input.touchGas = pressed;
    if (name === 'brake') this.input.touchBrake = pressed;
    if (name === 'drift') this.input.touchDrift = pressed;
    if (name === 'fire') {
      this.input.touchFire = pressed;
      if (pressed && this.mode === 'PLAYING' && this.player.weapon === 'fists' && !this.player.vehicleId) {
        this.triggerPunch();
      }
    }
    if (name === 'punch') {
      this.input.touchPunch = pressed;
      if (pressed && this.mode === 'PLAYING') this.triggerPunch();
    }
  }

  // --- Jump, Slide, Crouch ---
  triggerJump(): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING' || this.player.vehicleId || this.player.hijack || this.player.jumpZ > 1) return;
    this.player.crouching = false;
    this.player.jumpVz = 220;
    this.player.jumpZ = 2;
    this.sound.playJump();
    this.spawnBurst(this.player.x, this.player.y, '#E5E7EB', 5, 'dust');
  }

  triggerSlide(): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING' || this.player.vehicleId || this.player.hijack || this.player.slideTimer > 0) return;
    this.player.slideTimer = 0.48;
    this.player.crouching = true;
    this.player.vx = Math.cos(this.player.angle) * 345;
    this.player.vy = Math.sin(this.player.angle) * 345;
    this.sound.playSlide();
    this.spawnBurst(this.player.x, this.player.y, '#D6D3D1', 7, 'dust');
  }

  toggleCrouch(): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING' || this.player.vehicleId) return;
    this.player.crouching = !this.player.crouching;
    this.showToast(this.player.crouching ? 'Crouching' : 'Standing', '#CBD5E1');
    this.pushHudSnapshot();
  }

  triggerContextAction(): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING') return;

    if (this.player.insideStoreId) {
      const store = this.stores.find((s) => s.id === this.player.insideStoreId);
      if (store) {
        if (!store.robbed && this.player.y < 30) {
          this.startRobbery(store);
        } else {
          this.exitStore(store);
        }
      }
      return;
    }

    if (!this.player.vehicleId) {
      const doorStore = this.findNearbyStoreDoor();
      if (doorStore) {
        this.enterStore(doorStore);
        return;
      }
    }

    this.toggleVehicle();
  }

  triggerStoreExit(): void {
    if (!this.player.insideStoreId) return;
    const store = this.stores.find((s) => s.id === this.player.insideStoreId);
    if (store) this.exitStore(store);
  }

  triggerRobButton(): void {
    this.sound.unlock();
    if (!this.player.insideStoreId) return;
    const store = this.stores.find((s) => s.id === this.player.insideStoreId);
    if (store && !store.robbed) {
      this.startRobbery(store);
    }
  }

  triggerPunch(): void {
    if (this.mode !== 'PLAYING' || this.player.vehicleId || this.player.punchCooldown > 0) return;
    if (this.player.hijack) this.player.hijack = null;

    this.player.punchCooldown = 0.3;
    this.player.punchAnim = 1;
    this.sound.playPunch();

    if (this.player.insideStoreId) {
      const store = this.stores.find((s) => s.id === this.player.insideStoreId);
      if (store && !store.robbed && store.kind !== 'food') this.startRobbery(store);
      return;
    }

    if (this.mouseActive) this.aimAtMouse();
    const reachX = this.player.x + Math.cos(this.player.angle) * 32;
    const reachY = this.player.y + Math.sin(this.player.angle) * 32;

    let hitSomething = false;
    for (const p of this.peds) {
      if (p.state === 'dead') continue;
      if (dist(reachX, reachY, p.x, p.y) < 38) {
        hitSomething = true;
        this.punchCombo = this.punchComboTimer > 0 ? this.punchCombo + 1 : 1;
        this.punchComboTimer = 2.1;
        const comboBonus = Math.min(24, (this.punchCombo - 1) * 5);
        p.health -= 22 + this.save.upgrades.weapon * 6 + comboBonus;
        p.hitFlash = 1;
        const knockAng = Math.atan2(p.y - this.player.y, p.x - this.player.x);
        p.x += Math.cos(knockAng) * 26;
        p.y += Math.sin(knockAng) * 26;
        this.spawnBurst(p.x, p.y, '#FDE047', 6, 'spark');
        this.spawnBurst(p.x, p.y, '#FF5A4E', 4, 'impact');
        this.shake = Math.max(this.shake, 4.5 + Math.min(4, this.punchCombo));
        if (this.punchCombo >= 2) {
          this.sound.playCombo(this.punchCombo);
          this.spawnFloatingText(p.x, p.y - 26, `x${this.punchCombo} COMBO!`, '#FDE047', 1.05);
        }

        if (p.role === 'police') {
          p.state = 'stunned';
          p.stateTimer = 2.4;
          this.player.arrestProgress = Math.max(0, this.player.arrestProgress - 0.7);
          this.player.tackledTimer = 0;
          this.addWantedHeat(85);
          this.say(p, 'Assault on officer!', 'police', true);
        } else if (p.role === 'civilian' || p.role === 'beachgoer') {
          // Regular bump/punch: NO police call ("it ain't that serious")!
          p.state = 'flee';
          p.stateTimer = 3.2;
          this.say(p, BUMP_LINES[Math.floor(Math.random() * BUMP_LINES.length)], 'civilian');
        }
        if (p.health <= 0) this.killPed(p, false);
      }
    }

    if (!hitSomething) {
      const car = this.findNearestEnterableVehicle();
      if (car && car.locked && !car.windowBroken && dist(this.player.x, this.player.y, car.x, car.y) < 68) {
        car.windowBroken = true;
        car.locked = false;
        this.sound.playGlassBreak();
        this.spawnGlassBurst(car.x, car.y);
        this.spawnFloatingText(car.x, car.y - 24, 'WINDOW SMASHED', '#7DD3FC', 1.0);
        this.addWantedHeat(28);
      }
    }
  }

  toggleVehicle(): void {
    this.sound.unlock();
    if (this.mode !== 'PLAYING') return;

    if (this.player.vehicleId) {
      const v = this.vehicles.find((car) => car.id === this.player.vehicleId);
      if (v) {
        const sideAngle = v.angle - Math.PI / 2;
        const spec = VEHICLE_SPECS[v.kind];
        const exitX = v.x + Math.cos(sideAngle) * (spec.width * 0.85 + 16);
        const exitY = v.y + Math.sin(sideAngle) * (spec.width * 0.85 + 16);
        v.driver = 'none';
        v.steer = 0;
        v.doorOpen = 1;
        this.player.x = clamp(exitX, 80, WORLD_WIDTH - 80);
        this.player.y = clamp(exitY, 80, WORLD_HEIGHT - 80);
        this.player.angle = v.angle;
        this.player.vx = v.vx * 0.25;
        this.player.vy = v.vy * 0.25;
        if (spec.isBoat && isWaterAt(this.player.x, this.player.y)) {
          if (Math.abs(this.player.y - (PIER_RECT.y + PIER_RECT.h / 2)) < 160 && this.player.x < PIER_RECT.x + PIER_RECT.w + 90) {
            this.player.y = PIER_RECT.y + PIER_RECT.h / 2;
            this.player.x = Math.min(this.player.x, PIER_RECT.x + PIER_RECT.w - 28);
          }
        }
        this.pushOutOfBuildings(this.player, 14);
        this.sound.playCarDoor();
      }
      this.player.vehicleId = null;
      this.pushHudSnapshot();
      return;
    }

    const nearest = this.findNearestEnterableVehicle();
    if (!nearest) return;

    const sideAngle = nearest.angle - Math.PI / 2;
    const spec = VEHICLE_SPECS[nearest.kind];
    const doorOffset = spec.width * 0.55 + 14;
    if (nearest.driver === 'traffic') {
      nearest.speed *= 0.25;
      nearest.vx *= 0.25;
      nearest.vy *= 0.25;
    }

    this.player.hijack = {
      vehicleId: nearest.id,
      phase: 'walking',
      timer: 0,
      isLocked: nearest.locked && !nearest.windowBroken,
      hasDriver: nearest.driver === 'traffic' || nearest.driver === 'police' || nearest.driver === 'ambulance',
      doorSide: { x: Math.cos(sideAngle) * doorOffset, y: Math.sin(sideAngle) * doorOffset },
    };
    this.pushHudSnapshot();
  }

  private enterStore(store: Store): void {
    this.player.insideStoreId = store.id;
    this.player.x = 0;
    this.player.y = 115;
    this.player.angle = -Math.PI / 2;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hijack = null;
    this.sound.playCarDoor();
    this.showToast(store.name, store.accentColor);
    if (store.kind === 'food') {
      this.addSpeechBubble(0, -108, 'Hot burgers ready! Order up!', '#FDE047');
    } else if (!store.robbed) {
      this.addSpeechBubble(0, -108, 'Welcome in!', '#FFFFFF');
    } else {
      this.addSpeechBubble(0, -108, 'Already empty!', '#FCA5A5');
    }
    this.pushHudSnapshot();
  }

  private exitStore(store: Store): void {
    this.player.insideStoreId = null;
    this.player.x = store.doorX + 52;
    this.player.y = store.doorY;
    this.player.angle = 0;
    this.player.vx = 0;
    this.player.vy = 0;
    this.storeExitLockTimer = 1.6;
    store.robProgress = 0;
    this.sound.playCarDoor();
    this.pushHudSnapshot();
  }

  private startRobbery(store: Store): void {
    if (store.kind === 'food' || store.robbed || store.robProgress > 0) return;
    store.robProgress = 0.05;
    this.sound.playRobAlarm();
    this.sayAt(0, -105, ROBBERY_LINES[0], 'clerk', '#FF5A4E', true);
    this.showToast('Robbing Register...', '#F7B93E');
  }

  buyUpgrade(kind: 'engine' | 'armor' | 'weapon'): boolean {
    const level = this.save.upgrades[kind];
    if (level >= 3) return false;
    const cost = [1000, 2200, 4000][level];
    if (this.save.cash < cost) return false;
    this.save.cash -= cost;
    this.save.upgrades[kind] = level + 1;
    persistSaveData(this.save);
    this.sound.playRespray();
    this.pushHudSnapshot();
    return true;
  }

  selectStarterCar(car: 'coupe' | 'cabrio' | 'muscle'): boolean {
    const prices: Record<string, number> = { coupe: 0, cabrio: 0, muscle: 2500 };
    if (!this.save.unlockedCars.includes(car)) {
      const cost = prices[car] || 2000;
      if (this.save.cash < cost) return false;
      this.save.cash -= cost;
      this.save.unlockedCars.push(car);
    }
    this.save.starterCar = car;
    persistSaveData(this.save);
    this.sound.playPickup();
    this.pushHudSnapshot();
    return true;
  }

  selectPaint(hex: string): boolean {
    const swatch = PAINT_SWATCHES.find((s) => s.hex === hex);
    if (!swatch) return false;
    if (swatch.hex !== this.save.starterPaint && swatch.cost > 0) {
      if (this.save.cash < swatch.cost) return false;
      this.save.cash -= swatch.cost;
    }
    this.save.starterPaint = hex;
    persistSaveData(this.save);
    this.sound.playRespray();
    this.pushHudSnapshot();
    return true;
  }

  startNextMission(): void {
    const types: Array<Mission['kind']> = ['checkpoint_dash', 'package_drop', 'exotic_repo', 'rival_takedown'];
    const kind = types[(this.missionSeq - 1) % types.length];
    const id = this.missionSeq++;

    if (kind === 'checkpoint_dash') {
      const startIdx = Math.floor(Math.random() * MISSION_WAYPOINTS.length);
      const checkpoints: Vec2[] = [];
      for (let i = 0; i < 4; i++) {
        const pt = MISSION_WAYPOINTS[(startIdx + i * 2) % MISSION_WAYPOINTS.length];
        checkpoints.push({ x: pt.x, y: pt.y });
      }
      this.mission = {
        id,
        kind,
        title: 'City Sprint',
        subtitle: 'Hit all 4 gates',
        reward: 1800,
        timeLeft: 62,
        maxTime: 62,
        step: 1,
        totalSteps: checkpoints.length,
        target: checkpoints[0],
        checkpoints,
        stage: 'race',
      };
    } else if (kind === 'package_drop') {
      const pick = MISSION_WAYPOINTS[Math.floor(Math.random() * MISSION_WAYPOINTS.length)];
      this.pickups.push({
        id: `m_pkg_${id}`,
        kind: 'briefcase',
        x: pick.x + 35,
        y: pick.y - 35,
        value: 2200,
        bobPhase: 0,
        collected: false,
        isMission: true,
      });
      this.mission = {
        id,
        kind,
        title: 'Harbor Drop',
        subtitle: 'Grab the briefcase',
        reward: 2400,
        timeLeft: 75,
        maxTime: 75,
        step: 1,
        totalSteps: 2,
        target: { x: pick.x + 35, y: pick.y - 35 },
        stage: 'pickup',
      };
    } else if (kind === 'exotic_repo') {
      const spot = MISSION_WAYPOINTS[Math.floor(Math.random() * MISSION_WAYPOINTS.length)];
      const repoCar = this.spawnVehicle('coupe', spot.x + 30, spot.y, 0, '#FF5A4E', 'none', true, true);
      repoCar.isMissionTarget = true;
      this.mission = {
        id,
        kind,
        title: 'Exotic Boost',
        subtitle: 'Hijack the marked Veloce GT',
        reward: 2800,
        timeLeft: 80,
        maxTime: 80,
        step: 1,
        totalSteps: 2,
        target: { x: repoCar.x, y: repoCar.y },
        stage: 'pickup',
        vehicleId: repoCar.id,
      };
    } else {
      const anchor = Math.random() < 0.5 ? { x: 1410, y: 1270 } : { x: 2150, y: 1940 };
      for (let i = 0; i < 3; i++) {
        this.peds.push({
          id: `rival_${this.idSeq++}`,
          x: anchor.x + (i - 1) * 44,
          y: anchor.y + (i % 2) * 32,
          vx: 0,
          vy: 0,
          angle: Math.PI / 2,
          role: 'rival',
          shirtColor: '#18181B',
          skinColor: PED_SKINS[i % PED_SKINS.length],
          hairColor: '#111111',
          health: 65,
          maxHealth: 65,
          walkCycle: 0,
          speed: 135,
          state: 'chase',
          stateTimer: 0,
          fireCooldown: 0.7 + i * 0.25,
          hitFlash: 0,
          isMissionTarget: true,
          deathTimer: 0,
        });
      }
      this.mission = {
        id,
        kind,
        title: 'Crew Takedown',
        subtitle: 'Clear 3 marked targets',
        reward: 3200,
        timeLeft: 85,
        maxTime: 85,
        step: 1,
        totalSteps: 3,
        target: anchor,
        stage: 'eliminate',
      };
    }
    this.showToast(`Mission: ${this.mission.title}`, '#F7B93E');
  }

  // --- Initialization ---
  private initWorld(): void {
    this.vehicles = [];
    this.peds = [];
    this.projectiles = [];
    this.particles = [];
    this.tireMarks = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.speechBubbles = [];
    this.stores = STORES.map((s) => ({ ...s, robProgress: 0, robCooldown: 0, robbed: false }));

    const charSpec = CHARACTER_SPECS.find((c) => c.id === this.save.characterId) || CHARACTER_SPECS[0];
    const maxArmor = 50 + this.save.upgrades.armor * 35 + charSpec.armorBonus;
    const maxHealth = 100 + this.save.upgrades.armor * 20;

    this.player = {
      x: PLAYER_SPAWN_POS.x,
      y: PLAYER_SPAWN_POS.y,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      health: maxHealth,
      maxHealth,
      armor: maxArmor,
      maxArmor,
      vehicleId: null,
      walkCycle: 0,
      fireCooldown: 0,
      punchCooldown: 0,
      punchAnim: 0,
      jumpZ: 0,
      jumpVz: 0,
      slideTimer: 0,
      crouching: false,
      tackledTimer: 0,
      stunTimer: 0,
      ammo: 999,
      maxAmmo: 999,
      invulnTimer: 1.5,
      hitFlash: 0,
      inWater: false,
      swimCycle: 0,
      insideStoreId: null,
      hijack: null,
      arrestProgress: 0,
      weapon: 'pistol',
      underCarId: null,
      downed: false,
    };
    this.emsState = 'none';
    this.emsTimer = 0;
    this.emsAmbulanceId = null;
    this.hospitalFade = 0;

    const theme = CITY_THEMES[this.save.cityId];

    PARKED_CAR_SPOTS.forEach((spot, idx) => {
      const isStarter = idx === 0;
      const kind = isStarter ? this.save.starterCar : spot.kind;
      const color = isStarter ? this.save.starterPaint : undefined;
      this.spawnVehicle(kind, spot.x, spot.y, spot.angle, color, 'none', spot.isExotic, Boolean(spot.locked));
    });

    this.spawnVehicle('boat', MARINA_BOAT_SPAWN.x, MARINA_BOAT_SPAWN.y, 0.08, '#FAF6F0', 'none', true, false);

    // Living AI traffic (heavy yellow cabs in New York!)
    const trafficKinds: VehicleKind[] = theme.taxiOnly
      ? ['taxi', 'taxi', 'sedan', 'suv', 'taxi', 'coupe', 'taxi']
      : ['sedan', 'coupe', 'cabrio', 'suv', 'muscle', 'taxi', 'sedan'];

    for (let i = 0; i < 22; i++) {
      const horizontal = i % 2 === 0;
      if (horizontal) {
        const roadY = H_ROADS[i % H_ROADS.length];
        const dir = i % 4 === 0 ? 1 : -1;
        const laneY = roadY + (dir > 0 ? 31 : -31);
        const x = 320 + ((i * 255) % 3100);
        const v = this.spawnVehicle(trafficKinds[i % trafficKinds.length], x, laneY, dir > 0 ? 0 : Math.PI, undefined, 'traffic', false, i % 2 === 1);
        v.laneDir = { x: dir, y: 0 };
        v.targetSpeed = 165 + (i % 4) * 24;
      } else {
        const roadX = V_ROADS[i % V_ROADS.length];
        const dir = i % 4 === 1 ? 1 : -1;
        const laneX = roadX + (dir > 0 ? -31 : 31);
        const y = 320 + ((i * 245) % 2800);
        const v = this.spawnVehicle(trafficKinds[i % trafficKinds.length], laneX, y, dir > 0 ? Math.PI / 2 : -Math.PI / 2, undefined, 'traffic', false, i % 2 === 0);
        v.laneDir = { x: 0, y: dir };
        v.targetSpeed = 165 + (i % 4) * 24;
      }
    }

    // Patrolling police cruisers watching every city!
    POLICE_PATROL_ROUTES.forEach((rt) => {
      const cop = this.spawnVehicle('police', rt.x, rt.y, Math.atan2(rt.dirY, rt.dirX), '#18202D', 'police', false, true);
      cop.laneDir = { x: rt.dirX, y: rt.dirY };
      cop.targetSpeed = 135;
    });

    for (let i = 0; i < 48; i++) {
      const onBoardwalk = i < 18;
      const x = onBoardwalk ? BOARDWALK_X + 20 + (i % 3) * 14 : 380 + ((i * 285) % 3100);
      const y = onBoardwalk ? 260 + i * 165 : 380 + ((i * 235) % 2900);
      const p: Ped = {
        id: `ped_${this.idSeq++}`,
        x,
        y,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        role: 'civilian',
        shirtColor: PED_SHIRTS[i % PED_SHIRTS.length],
        skinColor: PED_SKINS[i % PED_SKINS.length],
        hairColor: PED_HAIR[i % PED_HAIR.length],
        health: 35,
        maxHealth: 35,
        walkCycle: Math.random() * 6,
        speed: 48 + (i % 4) * 11,
        state: 'walk',
        stateTimer: 1 + Math.random() * 3,
        fireCooldown: 0,
        hitFlash: 0,
        deathTimer: 0,
      };
      this.pushOutOfBuildings(p, 14);
      this.peds.push(p);
    }

    for (let i = 0; i < 10; i++) {
      const y = 420 + i * 190;
      if (y > 1790 && y < 2040) continue;
      this.peds.push({
        id: `bg_${this.idSeq++}`,
        x: 2560 + (i % 3) * 35,
        y,
        vx: 0,
        vy: 0,
        angle: 0,
        role: 'beachgoer',
        shirtColor: SWIMSUIT_COLORS[i % SWIMSUIT_COLORS.length],
        skinColor: PED_SKINS[i % PED_SKINS.length],
        hairColor: PED_HAIR[i % PED_HAIR.length],
        health: 35,
        maxHealth: 35,
        walkCycle: i,
        speed: 42,
        state: 'walk',
        stateTimer: 4,
        fireCooldown: 0,
        hitFlash: 0,
        deathTimer: 0,
      });
    }

    SWIMMER_SPOTS.forEach((spot, i) => {
      this.peds.push({
        id: `swim_${this.idSeq++}`,
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        role: 'swimmer',
        shirtColor: SWIMSUIT_COLORS[i % SWIMSUIT_COLORS.length],
        skinColor: PED_SKINS[i % PED_SKINS.length],
        hairColor: PED_HAIR[i % PED_HAIR.length],
        health: 30,
        maxHealth: 30,
        walkCycle: i * 1.4,
        speed: 32,
        state: 'swim',
        stateTimer: 10,
        fireCooldown: 0,
        hitFlash: 0,
        deathTimer: 0,
        swimCenter: { x: spot.x, y: spot.y },
        swimPhase: i * 0.9,
      });
    });

    const bonusSpots: Array<{ x: number; y: number; kind: 'cash' | 'health' | 'armor'; val: number }> = [
      { x: 2560, y: 1080, kind: 'cash', val: 450 },
      { x: 1410, y: 1490, kind: 'armor', val: 40 },
      { x: 2940, y: 1920, kind: 'cash', val: 600 },
      { x: 2375, y: 640, kind: 'cash', val: 350 },
      { x: 750, y: 740, kind: 'health', val: 45 },
      { x: 1940, y: 2050, kind: 'cash', val: 500 },
      { x: 420, y: 1400, kind: 'armor', val: 40 },
      { x: 2610, y: 2210, kind: 'cash', val: 500 },
    ];
    bonusSpots.forEach((b, i) => {
      this.pickups.push({
        id: `pk_${i}`,
        kind: b.kind,
        x: b.x,
        y: b.y,
        value: b.val,
        bobPhase: i * 0.8,
        collected: false,
      });
    });

    this.wanted = 0;
    this.wantedHeat = 0;
    this.wantedEscapeTimer = 0;
    this.currentDistrict = getDistrictAt(this.player.x, this.player.y, this.save.cityId);
  }

  private resetSession(): void {
    this.initWorld();
    this.mission = null;
    this.nextMissionCooldown = 0;
    this.camX = this.player.x;
    this.camY = this.player.y;
    this.shake = 0;
  }

  private spawnVehicle(
    kind: VehicleKind,
    x: number,
    y: number,
    angle: number,
    color?: string,
    driver: Vehicle['driver'] = 'none',
    isExotic = false,
    locked = false,
  ): Vehicle {
    const spec = VEHICLE_SPECS[kind];
    const pickedColor = color || spec.defaultColors[Math.floor(Math.random() * spec.defaultColors.length)];
    const v: Vehicle = {
      id: `veh_${this.idSeq++}`,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      angle,
      speed: 0,
      steer: 0,
      color: pickedColor,
      accentColor: kind === 'police' ? '#F8FAFC' : kind === 'ambulance' ? '#EF4444' : '#1E293B',
      health: spec.maxHealth,
      maxHealth: spec.maxHealth,
      driver,
      sirenPhase: Math.random() * Math.PI * 2,
      airZ: 0,
      airVz: 0,
      stuntAirTime: 0,
      isExotic,
      locked,
      windowBroken: false,
      doorOpen: 0,
      officerOut: false,
      pullOverShoutTimer: 1.5,
      dentFL: 0,
      dentFR: 0,
      dentRL: 0,
      dentRR: 0,
      smokeTimer: 0,
      destroyed: false,
      respawnTimer: 0,
      damageFlash: 0,
    };
    this.vehicles.push(v);
    return v;
  }

  private dispatchAmbulanceAndPolice(offendingCar: Vehicle): void {
    // Police chase THAT reckless car!
    const cops = this.vehicles.filter((v) => v.driver === 'police' && !v.destroyed);
    if (cops.length > 0) {
      const closestCop = cops.sort((a, b) => dist(a.x, a.y, offendingCar.x, offendingCar.y) - dist(b.x, b.y, offendingCar.x, offendingCar.y))[0];
      closestCop.chaseTargetVehicleId = offendingCar.id;
      this.sayAt(closestCop.x, closestCop.y - 30, 'Pursuing hit-and-run vehicle!', 'police', '#93C5FD', true);
    }

    // Dispatch EMS Ambulance if not already on scene!
    const existingAmb = this.vehicles.find((v) => v.driver === 'ambulance' && !v.destroyed);
    if (!existingAmb) {
      const ang = Math.random() * Math.PI * 2;
      const sx = clamp(this.player.x + Math.cos(ang) * 620, 220, 2320);
      const sy = clamp(this.player.y + Math.sin(ang) * 560, 220, 2400);
      const amb = this.spawnVehicle('ambulance', sx, sy, 0, '#F8FAFC', 'ambulance', false, false);
      amb.rescueTargetPos = { x: this.player.x, y: this.player.y };
      amb.rescueTimer = 18;
      this.pushOutOfBuildings(amb, 28);
      this.sayAt(amb.x, amb.y - 32, 'EMS dispatched to scene!', 'medic', '#FCA5A5', false);
    }
  }

  private applySoftBodyDent(v: Vehicle, worldHitX: number, worldHitY: number, intensity: number): void {
    if (!this.save.softBodyCrash) return;
    const dx = worldHitX - v.x;
    const dy = worldHitY - v.y;
    const cos = Math.cos(-v.angle);
    const sin = Math.sin(-v.angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;
    const amt = clamp(intensity * 0.48, 0.08, 0.45);
    if (localX >= 0) {
      if (localY < 0) v.dentFL = Math.min(1, v.dentFL + amt);
      else v.dentFR = Math.min(1, v.dentFR + amt);
    } else {
      if (localY < 0) v.dentRL = Math.min(1, v.dentRL + amt);
      else v.dentRR = Math.min(1, v.dentRR + amt);
    }
  }

  private say(ped: Ped, text: string, persona: VoicePersona, priority = false): void {
    this.addSpeechBubble(ped.x, ped.y - 24, text, persona === 'police' ? '#93C5FD' : persona === 'medic' ? '#FCA5A5' : '#FEF3C7', ped.id);
    this.sound.speak(text, persona, priority);
  }

  private sayAt(x: number, y: number, text: string, persona: VoicePersona, color = '#FEF3C7', priority = false): void {
    this.addSpeechBubble(x, y, text, color);
    this.sound.speak(text, persona, priority);
  }

  private addSpeechBubble(x: number, y: number, text: string, color = '#FFFFFF', followId?: string): void {
    this.speechBubbles.push({
      id: this.idSeq++,
      x,
      y,
      followId,
      text,
      life: 3.1,
      maxLife: 3.1,
      color,
    });
    if (this.speechBubbles.length > 8) this.speechBubbles.shift();
  }

  private alertWitnesses(cx: number, cy: number, line: string): void {
    let shouted = false;
    for (const p of this.peds) {
      if (p.state === 'dead' || p.role === 'swimmer' || p.role === 'police' || p.role === 'rival') continue;
      if (dist(cx, cy, p.x, p.y) < 340) {
        p.state = 'flee';
        p.stateTimer = 4.6;
        if (!shouted) {
          this.say(p, line, 'civilian', true);
          shouted = true;
        }
      }
    }
  }

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(rawDt, 0.05);

    this.worldTime += dt;
    this.updateTimeOfDay(dt);

    if (this.mode === 'LOADING') {
      this.loadingProgress += dt * 1.1;
      if (this.loadingProgress >= 1) {
        this.loadingProgress = 1;
        this.finishLoading();
      }
    } else if (this.mode === 'TITLE' || this.mode === 'GARAGE') {
      this.updateTraffic(dt);
      this.updatePeds(dt);
      this.updateParticles(dt);
      this.camX = 2240 + Math.sin(this.worldTime * 0.16) * 260;
      this.camY = 1280 + Math.cos(this.worldTime * 0.11) * 440;
      this.camZoom = 0.98;
      this.sound.updateContinuous(dt, false, 0, false, false, false, false, false);
    } else if (this.mode === 'PLAYING') {
      this.updateSimulation(dt);
    } else {
      this.sound.updateContinuous(dt, false, 0, false, false, false, false, false);
    }

    this.render();
    this.renderMinimap();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.075) {
      this.hudTimer = 0;
      this.pushHudSnapshot();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateTimeOfDay(dt: number): void {
    if (this.save.timeMode === 'DAY') this.timeOfDay = 0.25;
    else if (this.save.timeMode === 'SUNSET') this.timeOfDay = 0.62;
    else if (this.save.timeMode === 'DUSK') this.timeOfDay = 0.78;
    else if (this.save.timeMode === 'NIGHT') this.timeOfDay = 0.92;
    else this.timeOfDay = (this.timeOfDay + dt * 0.011) % 1;
  }

  private getTimeLabel(): string {
    if (this.timeOfDay < 0.48) return 'Day';
    if (this.timeOfDay < 0.68) return 'Sunset';
    if (this.timeOfDay < 0.8) return 'Dusk';
    return 'Night';
  }

  private getDarkness(): number {
    if (this.timeOfDay < 0.45) return 0;
    if (this.timeOfDay < 0.68) return ((this.timeOfDay - 0.45) / 0.23) * 0.22;
    if (this.timeOfDay < 0.85) return 0.22 + ((this.timeOfDay - 0.68) / 0.17) * 0.34;
    if (this.timeOfDay < 0.95) return 0.56;
    return 0.56 - ((this.timeOfDay - 0.95) / 0.05) * 0.56;
  }

  private updateSimulation(dt: number): void {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 28);
    if (this.resprayCooldown > 0) this.resprayCooldown -= dt;
    if (this.storeExitLockTimer > 0) this.storeExitLockTimer -= dt;
    if (this.player.invulnTimer > 0) this.player.invulnTimer -= dt;
    if (this.player.hitFlash > 0) this.player.hitFlash -= dt * 4;
    if (this.player.fireCooldown > 0) this.player.fireCooldown -= dt;
    if (this.player.punchCooldown > 0) this.player.punchCooldown -= dt;
    if (this.player.punchAnim > 0) this.player.punchAnim = Math.max(0, this.player.punchAnim - dt * 5.2);
    if (this.player.tackledTimer > 0) this.player.tackledTimer = Math.max(0, this.player.tackledTimer - dt);
    if (this.player.stunTimer > 0) this.player.stunTimer = Math.max(0, this.player.stunTimer - dt);

    if (this.toast) {
      this.toast.timer -= dt;
      if (this.toast.timer <= 0) this.toast = null;
    }
    if (this.stuntBanner) {
      this.stuntBanner.timer -= dt;
      if (this.stuntBanner.timer <= 0) this.stuntBanner = null;
    }

    for (const st of this.stores) {
      if (st.robCooldown > 0) {
        st.robCooldown -= dt;
        if (st.robCooldown <= 0) st.robbed = false;
      }
    }

    if (this.player.insideStoreId) {
      const store = this.stores.find((s) => s.id === this.player.insideStoreId);
      if (store) this.updateStoreInterior(store, dt);
      this.updateSpeechBubbles(dt);
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
      this.updateWanted(dt);
      this.sound.updateContinuous(dt, false, 0, false, false, this.wanted > 0, false, true);
      return;
    }

    // Update active EMS rescue stretcher sequence
    if (this.emsState !== 'none') {
      this.updateEmsSequence(dt);
    }

    // Update cycling traffic lights
    this.updateTrafficLights();

    // Update friend companion following player
    this.updateFriendCompanion(dt);

    // Send local player state to WebSocket multiplayer room (~14 Hz)
    this.mpSendTimer += dt;
    if (this.mpConnected && this.mpSendTimer >= 0.07) {
      this.mpSendTimer = 0;
      const pc = this.player.vehicleId ? this.vehicles.find((v) => v.id === this.player.vehicleId) : null;
      const charSpec = CHARACTER_SPECS.find((c) => c.id === this.save.characterId) || CHARACTER_SPECS[0];
      this.mp?.sendState({
        x: this.player.x,
        y: this.player.y,
        angle: this.player.angle,
        characterId: this.save.characterId,
        name: charSpec.name,
        cityId: this.save.cityId,
        vehicleKind: pc ? pc.kind : null,
        vehicleColor: pc ? pc.color : '#F6F1EA',
        health: Math.ceil(this.player.health),
        crouching: this.player.crouching,
        downed: this.player.downed,
        inWater: this.player.inWater,
      });
    }

    if (this.player.hijack && this.emsState === 'none') {
      this.updateHijackSequence(dt);
    }

    const playerCar = this.player.vehicleId
      ? this.vehicles.find((v) => v.id === this.player.vehicleId) || null
      : null;

    if (this.emsState !== 'none') {
      // Camera tracks downed player / ambulance smoothly during rescue
    } else if (playerCar) {
      this.updatePlayerVehicle(playerCar, dt);
      this.player.x = playerCar.x;
      this.player.y = playerCar.y;
      this.player.angle = playerCar.angle;
      if (this.punchComboTimer > 0) {
        this.punchComboTimer -= dt;
        if (this.punchComboTimer <= 0) this.punchCombo = 0;
      }
      // Update seagulls gliding over the beach and ocean
      for (const sg of this.seagulls) {
        sg.phase += dt * 4.2;
        sg.x += sg.vx * dt;
        sg.y += sg.vy * dt;
        if (sg.x < BEACH_START_X - 180 || sg.x > WORLD_WIDTH - 120) sg.vx *= -1;
        if (sg.y < 260 || sg.y > WORLD_HEIGHT - 260) sg.vy *= -1;
      }
      if ((this.input.fire || this.input.touchFire || this.mouseRightHeld) && this.player.weapon !== 'fists') this.tryFire();
    } else if (!this.player.hijack) {
      this.updatePlayerOnFoot(dt);
      // Clear underCarId once player clears the car footprint (able to pass underneath/through!)
      if (this.player.underCarId) {
        const car = this.vehicles.find((v) => v.id === this.player.underCarId);
        if (!car || dist(this.player.x, this.player.y, car.x, car.y) > 48) {
          this.player.underCarId = null;
        }
      }
      // Auto-enter store when walking right onto its glowing doorway mat!
      if (this.storeExitLockTimer <= 0 && !this.player.downed) {
        for (const s of this.stores) {
          if (dist(this.player.x, this.player.y, s.doorX, s.doorY) < 28) {
            this.enterStore(s);
            break;
          }
        }
      }
    }

    for (const v of this.vehicles) {
      if (v.doorOpen > 0 && (!this.player.hijack || this.player.hijack.vehicleId !== v.id)) {
        v.doorOpen = Math.max(0, v.doorOpen - dt * 2.2);
      }
    }

    if (dist(this.player.x, this.player.y, RESPAWN_GARAGE_POS.x, RESPAWN_GARAGE_POS.y) < 72 && this.resprayCooldown <= 0) {
      if (this.wanted > 0 || (playerCar && (playerCar.health < playerCar.maxHealth || playerCar.dentFL > 0 || playerCar.dentFR > 0)) || this.player.health < this.player.maxHealth) {
        this.resprayCooldown = 5;
        this.wanted = 0;
        this.wantedHeat = 0;
        this.wantedEscapeTimer = 0;
        this.player.arrestProgress = 0;
        this.player.health = this.player.maxHealth;
        this.player.armor = this.player.maxArmor;
        if (playerCar) {
          playerCar.health = playerCar.maxHealth;
          playerCar.color = PAINT_SWATCHES[Math.floor(Math.random() * PAINT_SWATCHES.length)].hex;
          playerCar.windowBroken = false;
          playerCar.dentFL = 0;
          playerCar.dentFR = 0;
          playerCar.dentRL = 0;
          playerCar.dentRR = 0;
          playerCar.smokeTimer = 0;
        }
        this.sound.playRespray();
        this.spawnFloatingText(this.player.x, this.player.y - 26, 'REPAIRED & RESPRAYED', '#4CD6C8', 1.15);
        this.showToast('Repaired, Dents Fixed & Heat Cleared', '#4CD6C8');
      }
    }

    this.updateTraffic(dt);
    this.updatePolice(dt);
    this.updateAmbulance(dt);
    this.updateVehicleCollisions(dt);
    this.updatePeds(dt);
    this.updateProjectiles(dt);
    this.updatePickups(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateSpeechBubbles(dt);
    if (this.save.playMode === 'missions') this.updateMission(dt);
    this.updateWanted(dt);

    const district = getDistrictAt(this.player.x, this.player.y, this.save.cityId);
    if (district !== this.currentDistrict) {
      this.currentDistrict = district;
      this.showToast(district, CITY_THEMES[this.save.cityId].accent);
    }

    let targetX = this.player.x;
    let targetY = this.player.y;
    let targetZoom = this.viewW < 640 ? 0.9 : 1.04;
    if (playerCar) {
      const look = clamp(Math.abs(playerCar.speed) * 0.34, 0, 145);
      targetX += Math.cos(playerCar.angle) * look;
      targetY += Math.sin(playerCar.angle) * look;
      targetZoom -= clamp(Math.abs(playerCar.speed) / 1450, 0, 0.24);
    }
    const camLerp = 1 - Math.exp(-dt * 6.5);
    this.camX += (targetX - this.camX) * camLerp;
    this.camY += (targetY - this.camY) * camLerp;
    this.camZoom += (targetZoom - this.camZoom) * (1 - Math.exp(-dt * 3.8));

    const speedNorm = playerCar ? clamp(Math.abs(playerCar.speed) / VEHICLE_SPECS[playerCar.kind].maxSpeed, 0, 1) : 0;
    const isDrifting = playerCar ? (this.input.drift || this.input.touchDrift || Math.abs(this.lateralVel(playerCar)) > 95) : false;
    const hasAmb = this.vehicles.some((v) => v.driver === 'ambulance' && !v.destroyed);
    const hasCopChase = this.wanted > 0 || this.vehicles.some((v) => v.driver === 'police' && Boolean(v.chaseTargetVehicleId));
    this.sound.updateContinuous(
      dt,
      Boolean(playerCar),
      speedNorm,
      isDrifting,
      playerCar ? Boolean(VEHICLE_SPECS[playerCar.kind].isBoat) : false,
      hasCopChase || hasAmb,
      hasAmb && !hasCopChase,
      true,
    );
  }

  private updateStoreInterior(store: Store, dt: number): void {
    let mx = 0;
    let my = 0;
    if (this.input.joyActive) {
      mx = this.input.joyX;
      my = this.input.joyY;
    } else {
      if (this.input.left) mx -= 1;
      if (this.input.right) mx += 1;
      if (this.input.up) my -= 1;
      if (this.input.down) my += 1;
    }
    const mag = Math.hypot(mx, my);
    if (mag > 0.08) {
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }
      this.player.x = clamp(this.player.x + mx * 195 * dt, -155, 155);
      this.player.y = clamp(this.player.y + my * 195 * dt, -52, 165);
      this.player.angle = Math.atan2(my, mx);
      this.player.walkCycle += dt * 10;
    }

    if (store.robProgress > 0 && !store.robbed) {
      store.robProgress += dt * 0.42;
      if (store.robProgress >= 1) {
        store.robbed = true;
        store.robProgress = 0;
        store.robCooldown = 60;
        this.awardCash(store.cashValue);
        this.save.storesRobbed++;
        persistSaveData(this.save);
        this.sound.playMissionComplete();
        this.addWantedHeat(105);
        this.spawnBurst(0, -68, '#4ADE80', 18, 'cash');
        this.spawnFloatingText(0, -82, `+$${store.cashValue.toLocaleString()}`, '#4ADE80', 1.4);
        this.showToast(`Robbed ${store.name} · +$${store.cashValue.toLocaleString()}`, '#4ADE80');
        this.sayAt(0, -108, '911! Store robbed!', 'clerk', '#FF5A4E', true);
        this.alertWitnesses(store.doorX, store.doorY, '911! Store just got robbed!');
      }
    }

    if ((this.input.fire || this.input.touchFire) && store.kind !== 'food' && !store.robbed && store.robProgress === 0) {
      this.sound.playShot(this.player.weapon);
      this.startRobbery(store);
    }

    if (this.player.y >= 158 && Math.abs(this.player.x) < 42) {
      this.exitStore(store);
    }
  }

  private updateHijackSequence(dt: number): void {
    const h = this.player.hijack;
    if (!h) return;
    const v = this.vehicles.find((car) => car.id === h.vehicleId);
    if (!v || v.destroyed) {
      this.player.hijack = null;
      return;
    }

    const sideAngle = v.angle - Math.PI / 2;
    const spec = VEHICLE_SPECS[v.kind];
    const doorOffset = spec.width * 0.55 + 14;
    const doorX = v.x + Math.cos(sideAngle) * doorOffset;
    const doorY = v.y + Math.sin(sideAngle) * doorOffset;

    if (h.phase === 'walking') {
      const dx = doorX - this.player.x;
      const dy = doorY - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 10) {
        const move = Math.min(d, 265 * dt);
        this.player.x += (dx / d) * move;
        this.player.y += (dy / d) * move;
        this.player.angle = Math.atan2(dy, dx);
        this.player.walkCycle += dt * 12;
      } else {
        this.player.angle = v.angle + Math.PI / 2;
        if (h.isLocked) {
          h.phase = 'breaking';
          h.timer = 0.42;
          this.player.punchAnim = 1;
          this.sound.playGlassBreak();
          this.spawnGlassBurst(v.x + Math.cos(sideAngle) * 14, v.y + Math.sin(sideAngle) * 14);
          this.shake = Math.max(this.shake, 5);
          v.windowBroken = true;
          v.locked = false;
          this.showToast('Window Broken!', '#7DD3FC');
          this.addWantedHeat(28);
        } else {
          h.phase = 'opening';
          h.timer = 0.28;
          this.sound.playCarDoor();
        }
      }
    } else if (h.phase === 'breaking') {
      h.timer -= dt;
      if (h.timer <= 0) {
        h.phase = 'opening';
        h.timer = 0.26;
        this.sound.playCarDoor();
      }
    } else if (h.phase === 'opening') {
      v.doorOpen = Math.min(1, v.doorOpen + dt * 4.5);
      h.timer -= dt;
      if (h.timer <= 0) {
        if (h.hasDriver) {
          h.phase = 'pulling';
          h.timer = 0.45;
          const driverPed: Ped = {
            id: `drv_${this.idSeq++}`,
            x: doorX + Math.cos(sideAngle) * 20,
            y: doorY + Math.sin(sideAngle) * 20,
            vx: Math.cos(sideAngle) * 65,
            vy: Math.sin(sideAngle) * 65,
            angle: sideAngle + Math.PI,
            role: v.driver === 'police' ? 'police' : 'civilian',
            shirtColor: v.driver === 'police' ? '#1E3A8A' : PED_SHIRTS[Math.floor(Math.random() * PED_SHIRTS.length)],
            skinColor: PED_SKINS[Math.floor(Math.random() * PED_SKINS.length)],
            hairColor: PED_HAIR[Math.floor(Math.random() * PED_HAIR.length)],
            health: 40,
            maxHealth: 40,
            walkCycle: 0,
            speed: v.driver === 'police' ? 145 : 120,
            state: v.driver === 'police' ? 'arrest' : 'flee',
            stateTimer: 6,
            fireCooldown: 1,
            hitFlash: 0,
            deathTimer: 0,
          };
          this.peds.push(driverPed);
          this.sound.playPunch();
          if (v.driver === 'police') {
            this.addWantedHeat(135);
            this.say(driverPed, 'Hey! Patrol car!', 'police', true);
          } else {
            this.addWantedHeat(42);
            this.say(driverPed, 'Hey! My car!', 'driver', true);
          }
          v.driver = 'none';
        } else {
          h.phase = 'entering';
          h.timer = 0.22;
        }
      }
    } else if (h.phase === 'pulling') {
      h.timer -= dt;
      if (h.timer <= 0) {
        h.phase = 'entering';
        h.timer = 0.2;
      }
    } else if (h.phase === 'entering') {
      this.player.x += (v.x - this.player.x) * Math.min(1, dt * 14);
      this.player.y += (v.y - this.player.y) * Math.min(1, dt * 14);
      h.timer -= dt;
      if (h.timer <= 0) {
        v.driver = 'player';
        v.doorOpen = 0;
        this.player.vehicleId = v.id;
        this.player.hijack = null;
        this.sound.playCarDoor();
        this.showToast(VEHICLE_SPECS[v.kind].name, '#F7B93E');
      }
    }
  }

  private lateralVel(v: Vehicle): number {
    const rightX = -Math.sin(v.angle);
    const rightY = Math.cos(v.angle);
    return v.vx * rightX + v.vy * rightY;
  }

  private updatePlayerOnFoot(dt: number): void {
    const charSpec = CHARACTER_SPECS.find((c) => c.id === this.save.characterId) || CHARACTER_SPECS[0];

    // Jump gravity arc
    if (this.player.jumpZ > 0 || this.player.jumpVz > 0) {
      this.player.jumpVz -= 680 * dt;
      this.player.jumpZ += this.player.jumpVz * dt;
      if (this.player.jumpZ <= 0) {
        this.player.jumpZ = 0;
        this.player.jumpVz = 0;
        this.spawnBurst(this.player.x, this.player.y, '#D6D3D1', 4, 'dust');
      }
    }

    // Active forward slide
    if (this.player.slideTimer > 0) {
      this.player.slideTimer -= dt;
      this.player.x = clamp(this.player.x + this.player.vx * dt, 70, WORLD_WIDTH - 90);
      this.player.y = clamp(this.player.y + this.player.vy * dt, 70, WORLD_HEIGHT - 90);
      this.player.vx *= Math.exp(-dt * 2.6);
      this.player.vy *= Math.exp(-dt * 2.6);
      if (Math.random() < 0.55) {
        this.spawnBurst(this.player.x, this.player.y, '#E7E5E4', 1, 'dust');
      }
      this.pushOutOfBuildings(this.player, 14);
      if (this.player.slideTimer <= 0) this.player.crouching = false;
      return;
    }

    // Tackled or hit stun
    if (this.player.tackledTimer > 0 || this.player.stunTimer > 0) {
      this.player.vx *= Math.exp(-dt * 8);
      this.player.vy *= Math.exp(-dt * 8);
      this.player.x = clamp(this.player.x + this.player.vx * dt, 70, WORLD_WIDTH - 90);
      this.player.y = clamp(this.player.y + this.player.vy * dt, 70, WORLD_HEIGHT - 90);
      return;
    }

    let mx = 0;
    let my = 0;
    if (this.input.joyActive) {
      mx = this.input.joyX;
      my = this.input.joyY;
    } else {
      if (this.input.left) mx -= 1;
      if (this.input.right) mx += 1;
      if (this.input.up) my -= 1;
      if (this.input.down) my += 1;
    }

    const inWater = isWaterAt(this.player.x, this.player.y);
    this.player.inWater = inWater;
    const mag = Math.hypot(mx, my);
    if (mag > 0.08) {
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }
      const baseSpeed = inWater ? 128 : this.player.crouching ? 132 : 228;
      const moveSpeed = baseSpeed * charSpec.speedBonus;
      this.player.vx = mx * moveSpeed;
      this.player.vy = my * moveSpeed;
      const targetAngle = Math.atan2(my, mx);
      this.player.angle += angleDiff(this.player.angle, targetAngle) * Math.min(1, dt * 14);
      this.player.walkCycle += dt * 10.5 * Math.min(1, mag);
      this.stepSoundTimer -= dt;
      if (this.stepSoundTimer <= 0) {
        this.stepSoundTimer = inWater ? 0.34 : 0.28;
        this.sound.playFootstep(inWater);
      }
      if (inWater) {
        this.player.swimCycle += dt * 7.2 * Math.min(1, mag);
        if (Math.random() < 0.45) this.spawnWake(this.player.x, this.player.y, 13);
      }
    } else {
      this.player.vx *= Math.exp(-dt * 14);
      this.player.vy *= Math.exp(-dt * 14);
      if (inWater) this.player.swimCycle += dt * 2.2;
    }

    if (this.punchComboTimer > 0) {
      this.punchComboTimer -= dt;
      if (this.punchComboTimer <= 0) this.punchCombo = 0;
    }
    for (const sg of this.seagulls) {
      sg.phase += dt * 4.2;
      sg.x += sg.vx * dt;
      sg.y += sg.vy * dt;
      if (sg.x < BEACH_START_X - 180 || sg.x > WORLD_WIDTH - 120) sg.vx *= -1;
      if (sg.y < 260 || sg.y > WORLD_HEIGHT - 260) sg.vy *= -1;
    }

    // Smooth cursor facing on PC when holding Right Click or armed
    if (this.mouseActive && (this.mouseRightHeld || this.player.weapon !== 'fists')) {
      this.aimAtMouse();
    }

    this.player.x = clamp(this.player.x + this.player.vx * dt, 70, WORLD_WIDTH - 90);
    this.player.y = clamp(this.player.y + this.player.vy * dt, 70, WORLD_HEIGHT - 90);
    this.pushOutOfBuildings(this.player, 14);

    if (this.input.fire || this.input.touchFire || this.mouseRightHeld) {
      if (this.player.weapon === 'fists') this.triggerPunch();
      else this.tryFire();
    }
  }

  private updatePlayerVehicle(v: Vehicle, dt: number): void {
    const spec = VEHICLE_SPECS[v.kind];
    const engineBoost = 1 + this.save.upgrades.engine * 0.1;
    const maxSpeed = spec.maxSpeed * engineBoost;
    const accel = spec.accel * engineBoost;

    let throttle = 0;
    let steerInput = 0;
    const drifting = this.input.drift || this.input.touchDrift;

    if (this.input.up || this.input.touchGas) throttle += 1;
    if (this.input.down || this.input.touchBrake) throttle -= 1;
    if (this.input.left || this.input.touchLeft) steerInput -= 1;
    if (this.input.right || this.input.touchRight) steerInput += 1;

    if (this.input.joyActive && Math.abs(this.input.joyX) > 0.15) {
      steerInput = clamp(this.input.joyX * 1.15, -1, 1);
      if (!this.input.touchGas && !this.input.touchBrake && Math.abs(this.input.joyY) > 0.2) {
        throttle = -this.input.joyY;
      }
    }

    const fwdX = Math.cos(v.angle);
    const fwdY = Math.sin(v.angle);
    const rightX = -fwdY;
    const rightY = fwdX;

    let fwdSpeed = v.vx * fwdX + v.vy * fwdY;
    let latSpeed = v.vx * rightX + v.vy * rightY;

    if (throttle > 0) fwdSpeed += accel * throttle * dt;
    else if (throttle < 0) {
      if (fwdSpeed > 35) fwdSpeed += throttle * accel * 1.65 * dt;
      else fwdSpeed += throttle * accel * 0.72 * dt;
    } else {
      fwdSpeed *= Math.exp(-dt * (spec.isBoat ? 1.0 : 1.7));
    }

    const onSand = !spec.isBoat && v.x > BEACH_START_X && !isOnPier(v.x, v.y);
    const inWater = isWaterAt(v.x, v.y);
    if (!spec.isBoat && inWater && v.airZ <= 2) {
      fwdSpeed *= Math.exp(-dt * 4.2);
      if (Math.abs(fwdSpeed) > 25 && Math.random() < 0.5) this.spawnWake(v.x, v.y, 18);
    } else if (onSand) {
      fwdSpeed = clamp(fwdSpeed, -spec.reverseSpeed * 0.75, maxSpeed * 0.8);
    }
    if (spec.isBoat && !inWater) fwdSpeed *= Math.exp(-dt * 5.5);

    fwdSpeed = clamp(fwdSpeed, -spec.reverseSpeed, maxSpeed);

    const speedFactor = clamp(Math.abs(fwdSpeed) / 145, 0, 1);
    const dirSign = fwdSpeed >= -5 ? 1 : -1;
    const turnBoost = drifting ? 1.38 : 1.0;
    v.steer += (steerInput - v.steer) * Math.min(1, dt * 12);
    if (v.airZ <= 2) v.angle += v.steer * spec.turnRate * turnBoost * speedFactor * dirSign * dt;

    const grip = drifting ? spec.grip * 0.34 : spec.grip;
    latSpeed *= Math.exp(-dt * grip);

    const nFwdX = Math.cos(v.angle);
    const nFwdY = Math.sin(v.angle);
    const nRightX = -nFwdY;
    const nRightY = nFwdX;

    v.vx = nFwdX * fwdSpeed + nRightX * latSpeed;
    v.vy = nFwdY * fwdSpeed + nRightY * latSpeed;
    v.speed = fwdSpeed;

    const prevX = v.x;
    const prevY = v.y;
    v.x = clamp(v.x + v.vx * dt, 70, WORLD_WIDTH - 90);
    v.y = clamp(v.y + v.vy * dt, 70, WORLD_HEIGHT - 90);

    if (v.airZ > 0 || v.airVz > 0) {
      v.airVz -= 260 * dt;
      v.airZ += v.airVz * dt;
      v.stuntAirTime += dt;
      if (v.airZ <= 0) {
        v.airZ = 0;
        v.airVz = 0;
        if (v.stuntAirTime > 0.35 && v.stuntStartPos) {
          const jumpDist = Math.round(dist(v.stuntStartPos.x, v.stuntStartPos.y, v.x, v.y) / 4);
          const bonus = Math.max(250, jumpDist * 18);
          this.awardCash(bonus);
          this.save.stuntsLanded++;
          persistSaveData(this.save);
          this.sound.playStunt();
          this.shake = Math.max(this.shake, 7);
          this.stuntBanner = { id: this.toastSeq++, text: `STUNT JUMP · ${jumpDist}m`, bonus, timer: 2.6 };
          this.spawnBurst(v.x, v.y, '#F7B93E', 14, 'spark');
        }
        v.stuntAirTime = 0;
        v.stuntStartPos = undefined;
      }
    } else if (!spec.isBoat) {
      for (const ramp of JUMP_RAMPS) {
        if (v.x >= ramp.x && v.x <= ramp.x + ramp.w && v.y >= ramp.y && v.y <= ramp.y + ramp.h) {
          if (Math.abs(fwdSpeed) > 215) {
            v.airVz = 145 + Math.min(95, Math.abs(fwdSpeed) * 0.2);
            v.airZ = 4;
            v.stuntStartPos = { x: v.x, y: v.y };
            v.stuntAirTime = 0;
            this.spawnBurst(v.x, v.y, '#F7B93E', 8, 'spark');
          }
        }
      }
    }

    if (v.airZ <= 1 && !spec.isBoat) {
      const slip = Math.abs(latSpeed);
      if ((slip > 68 || (drifting && Math.abs(fwdSpeed) > 150)) && !inWater) {
        const rearX = -nFwdX * (spec.length * 0.34);
        const rearY = -nFwdY * (spec.length * 0.34);
        const wheelOff = spec.width * 0.38;
        this.addTireMark(prevX + rearX + nRightX * wheelOff, prevY + rearY + nRightY * wheelOff, v.x + rearX + nRightX * wheelOff, v.y + rearY + nRightY * wheelOff, onSand ? 'rgba(180,145,95,0.4)' : 'rgba(20,18,24,0.42)', 4.5);
        this.addTireMark(prevX + rearX - nRightX * wheelOff, prevY + rearY - nRightY * wheelOff, v.x + rearX - nRightX * wheelOff, v.y + rearY - nRightY * wheelOff, onSand ? 'rgba(180,145,95,0.4)' : 'rgba(20,18,24,0.42)', 4.5);
        if (Math.random() < (this.save.graphicsQuality === 'low' ? 0.25 : 0.65)) {
          this.particles.push({
            x: v.x + rearX + (Math.random() - 0.5) * 20,
            y: v.y + rearY + (Math.random() - 0.5) * 20,
            vx: -v.vx * 0.1 + (Math.random() - 0.5) * 20,
            vy: -v.vy * 0.1 + (Math.random() - 0.5) * 20,
            size: 7,
            endSize: 22,
            alpha: onSand ? 0.38 : 0.28,
            life: 0.45,
            maxLife: 0.45,
            color: onSand ? '#EED2A4' : '#F4F4F5',
            kind: 'smoke',
          });
        }
      }
    } else if (spec.isBoat && inWater && Math.abs(fwdSpeed) > 35 && Math.random() < 0.75) {
      const sternX = v.x - nFwdX * (spec.length * 0.45);
      const sternY = v.y - nFwdY * (spec.length * 0.45);
      this.spawnWake(sternX + nRightX * 8, sternY + nRightY * 8, 12);
      this.spawnWake(sternX - nRightX * 8, sternY - nRightY * 8, 12);
    }

    if (v.airZ < 24) {
      const hitPoint = this.resolveVehicleBuildingCollision(v);
      if (hitPoint && Math.abs(fwdSpeed) > 130) {
        const impact = clamp(Math.abs(fwdSpeed) / 500, 0.2, 1);
        this.sound.playCrash(impact);
        this.shake = Math.max(this.shake, impact * 9);
        v.damageFlash = 1;
        this.applySoftBodyDent(v, hitPoint.x, hitPoint.y, impact);
        this.damageVehicle(v, impact * 14);
        this.spawnBurst(hitPoint.x, hitPoint.y, '#F7B93E', 6, 'spark');
      }
    }

    if (v.health < v.maxHealth * 0.45) {
      v.smokeTimer += dt;
      if (v.smokeTimer > 0.09) {
        v.smokeTimer = 0;
        const hoodX = v.x + Math.cos(v.angle) * (spec.length * 0.36);
        const hoodY = v.y + Math.sin(v.angle) * (spec.length * 0.36);
        this.particles.push({
          x: hoodX,
          y: hoodY,
          vx: (Math.random() - 0.5) * 18,
          vy: -20,
          size: 8,
          endSize: 26,
          alpha: 0.5,
          life: 0.6,
          maxLife: 0.6,
          color: v.health < v.maxHealth * 0.2 ? '#2B2B2B' : '#94A3B8',
          kind: 'smoke',
        });
      }
    }
  }

  private updateTrafficLights(): void {
    const cycle = 14;
    for (const tl of this.trafficLights) {
      const t = (this.worldTime + tl.phaseOffset) % cycle;
      if (t < 5.5) {
        tl.stateNS = 'green';
        tl.stateEW = 'red';
      } else if (t < 7.0) {
        tl.stateNS = 'yellow';
        tl.stateEW = 'red';
      } else if (t < 12.5) {
        tl.stateNS = 'red';
        tl.stateEW = 'green';
      } else {
        tl.stateNS = 'red';
        tl.stateEW = 'yellow';
      }
    }
  }

  private isBlockedByRedLight(v: Vehicle, dir: Vec2): boolean {
    const stopDistMin = ROAD_WIDTH / 2 + 12;
    const stopDistMax = ROAD_WIDTH / 2 + 54;
    for (const tl of this.trafficLights) {
      const dx = tl.x - v.x;
      const dy = tl.y - v.y;
      if (Math.abs(dir.x) > 0.5) {
        if (Math.abs(dy) > ROAD_WIDTH * 0.65) continue;
        const ahead = dx * dir.x;
        if (ahead > stopDistMin && ahead < stopDistMax && tl.stateEW === 'red') return true;
      } else {
        if (Math.abs(dx) > ROAD_WIDTH * 0.65) continue;
        const ahead = dy * dir.y;
        if (ahead > stopDistMin && ahead < stopDistMax && tl.stateNS === 'red') return true;
      }
    }
    return false;
  }

  private updateTraffic(dt: number): void {
    for (const v of this.vehicles) {
      if (v.damageFlash > 0) v.damageFlash -= dt * 4;
      if (v.destroyed) {
        v.respawnTimer -= dt;
        if (v.respawnTimer <= 0) {
          v.destroyed = false;
          v.health = v.maxHealth;
        }
        continue;
      }
      if (v.driver !== 'traffic') continue;

      const dir = v.laneDir || { x: 1, y: 0 };
      const spd = v.targetSpeed || 170;
      let blocked = this.isBlockedByRedLight(v, dir);
      if (!blocked) {
        for (const other of this.vehicles) {
          if (other === v || other.destroyed) continue;
          const dx = other.x - v.x;
          const dy = other.y - v.y;
          const ahead = dx * dir.x + dy * dir.y;
          const perp = Math.abs(dx * -dir.y + dy * dir.x);
          if (ahead > 28 && ahead < 122 && perp < 30) {
            blocked = true;
            break;
          }
        }
      }
      const wantedSpd = blocked ? 0 : spd;
      v.speed += (wantedSpd - v.speed) * Math.min(1, dt * (blocked ? 6 : 3.2));
      if (Math.abs(v.speed) < 2) v.speed = 0;
      v.vx = dir.x * v.speed;
      v.vy = dir.y * v.speed;
      v.angle = Math.atan2(dir.y, dir.x);
      v.x += v.vx * dt;
      v.y += v.vy * dt;

      if (dir.x > 0 && v.x > 3620) v.x = 200;
      if (dir.x < 0 && v.x < 200) v.x = 3620;
      if (dir.y > 0 && v.y > 3380) v.y = 220;
      if (dir.y < 0 && v.y < 220) v.y = 3380;
    }
  }

  private triggerEmsRescue(hittingCar: Vehicle): void {
    if (this.emsState !== 'none') return;
    this.player.downed = true;
    this.player.underCarId = hittingCar.id;
    this.player.hijack = null;
    this.player.vehicleId = null;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.crouching = false;
    this.emsState = 'downed';
    this.emsTimer = 1.6;
    this.emsAmbulanceId = null;
    this.hospitalFade = 0;
    this.sound.playCrash(0.95);
    this.shake = Math.max(this.shake, 14);
    this.spawnBurst(this.player.x, this.player.y, '#EF4444', 12, 'impact');
    this.alertWitnesses(this.player.x, this.player.y, CAR_HIT_LINES[Math.floor(Math.random() * CAR_HIT_LINES.length)]);
    if (hittingCar.driver === 'traffic') {
      this.dispatchAmbulanceAndPolice(hittingCar);
    }
    this.showToast('You got hit! Waiting for Paramedics...', '#EF4444');
    this.pushHudSnapshot();
  }

  private updateEmsSequence(dt: number): void {
    this.emsTimer -= dt;
    let amb = this.emsAmbulanceId ? this.vehicles.find((v) => v.id === this.emsAmbulanceId && !v.destroyed) : null;

    if (this.emsState === 'downed') {
      if (this.emsTimer <= 0) {
        if (!amb) {
          // Spawn EMS ambulance on a clear road lane near the player!
          const nearestRoadX = V_ROADS.reduce((best, r) => (Math.abs(r - this.player.x) < Math.abs(best - this.player.x) ? r : best), V_ROADS[0]);
          const nearestRoadY = H_ROADS.reduce((best, r) => (Math.abs(r - this.player.y) < Math.abs(best - this.player.y) ? r : best), H_ROADS[0]);
          const useVertical = Math.abs(nearestRoadX - this.player.x) < Math.abs(nearestRoadY - this.player.y);
          const sx = useVertical ? nearestRoadX : clamp(this.player.x - 320, 220, SHORE_X - 90);
          const sy = useVertical ? clamp(this.player.y + 320, 220, WORLD_HEIGHT - 220) : nearestRoadY;
          const initAng = Math.atan2(this.player.y - sy, this.player.x - sx);
          amb = this.spawnVehicle('ambulance', sx, sy, initAng, '#F8FAFC', 'ambulance', false, false);
          this.pushOutOfBuildings(amb, 30);
          amb.rescueTargetPos = { x: this.player.x, y: this.player.y + 46 };
          this.emsAmbulanceId = amb.id;
        }
        this.emsState = 'ambulance_arriving';
        this.emsTimer = 7.5;
        this.sound.speak('EMS en route', 'medic', true);
        this.showToast('Ambulance En Route!', '#38BDF8');
      }
      return;
    }

    if (this.emsState === 'ambulance_arriving') {
      if (!amb) {
        this.emsState = 'fade_black';
        this.emsTimer = 1.6;
        return;
      }
      amb.sirenPhase += dt * 14;
      const targetX = this.player.x + 24;
      const targetY = this.player.y + 54;
      const d = dist(amb.x, amb.y, targetX, targetY);
      if (d > 68 && this.emsTimer > 0) {
        this.steerVehicleAvoidingBuildings(amb, targetX, targetY, clamp(d * 2.2 + 120, 140, 320), dt);
        this.camX += (this.player.x - this.camX) * Math.min(1, dt * 4);
        this.camY += (this.player.y - this.camY) * Math.min(1, dt * 4);
      } else {
        amb.speed = 0;
        amb.vx = 0;
        amb.vy = 0;
        // Park right next to player if timer elapsed while blocked
        if (d > 140) {
          amb.x = clamp(this.player.x + 56, 120, SHORE_X - 70);
          amb.y = clamp(this.player.y + 46, 120, WORLD_HEIGHT - 120);
          this.pushOutOfBuildings(amb, 28);
        }
        this.emsMedicPos = { x: amb.x - Math.cos(amb.angle) * 24, y: amb.y - Math.sin(amb.angle) * 24 };
        this.emsStretcherPos = { x: this.emsMedicPos.x + 12, y: this.emsMedicPos.y + 8 };
        this.emsState = 'medic_stretcher';
        this.emsTimer = 3.6;
        this.sound.playCarDoor();
        this.sound.speak('EMS here!', 'medic', true);
        this.addSpeechBubble(this.emsMedicPos.x, this.emsMedicPos.y - 26, 'EMS here! Bring the stretcher!', '#FCA5A5');
      }
      return;
    }

    if (this.emsState === 'medic_stretcher') {
      const d = dist(this.emsMedicPos.x, this.emsMedicPos.y, this.player.x, this.player.y);
      if (d > 22 && this.emsTimer > 0) {
        const ang = this.moveTowardAvoidingBuildings(this.emsMedicPos, this.player.x, this.player.y, 118, 12, dt);
        this.emsMedicAngle = ang;
        this.emsStretcherPos.x = this.emsMedicPos.x + Math.cos(ang) * 22;
        this.emsStretcherPos.y = this.emsMedicPos.y + Math.sin(ang) * 22;
      } else {
        this.emsState = 'loading';
        this.emsTimer = 3.2;
        this.player.underCarId = null;
        this.addSpeechBubble(this.emsMedicPos.x, this.emsMedicPos.y - 24, 'Loading onto stretcher!', '#4ADE80');
      }
      return;
    }

    if (this.emsState === 'loading') {
      const bayX = amb ? amb.x - Math.cos(amb.angle) * 40 : this.player.x;
      const bayY = amb ? amb.y - Math.sin(amb.angle) * 40 : this.player.y;
      const d = dist(this.emsMedicPos.x, this.emsMedicPos.y, bayX, bayY);
      if (d > 18 && this.emsTimer > 0) {
        const ang = this.moveTowardAvoidingBuildings(this.emsMedicPos, bayX, bayY, 108, 12, dt);
        this.emsMedicAngle = ang;
        this.emsStretcherPos.x = this.emsMedicPos.x + Math.cos(ang) * 20;
        this.emsStretcherPos.y = this.emsMedicPos.y + Math.sin(ang) * 20;
        this.player.x = this.emsStretcherPos.x;
        this.player.y = this.emsStretcherPos.y;
      } else {
        this.emsState = 'driving_hospital';
        this.emsTimer = 7.5;
        this.sound.playCarDoor();
        this.showToast('Driving to City General Hospital...', '#38BDF8');
      }
      return;
    }

    if (this.emsState === 'driving_hospital') {
      if (amb) {
        amb.sirenPhase += dt * 14;
        this.steerVehicleAvoidingBuildings(amb, HOSPITAL_AMBULANCE_BAY.x, HOSPITAL_AMBULANCE_BAY.y, 385, dt);
        this.player.x = amb.x;
        this.player.y = amb.y;
        this.camX += (amb.x - this.camX) * Math.min(1, dt * 5.5);
        this.camY += (amb.y - this.camY) * Math.min(1, dt * 5.5);
      }
      if (this.emsTimer <= 0 || (amb && dist(amb.x, amb.y, HOSPITAL_AMBULANCE_BAY.x, HOSPITAL_AMBULANCE_BAY.y) < 125)) {
        this.emsState = 'fade_black';
        this.emsTimer = 1.8;
      }
      return;
    }

    if (this.emsState === 'fade_black') {
      this.hospitalFade = Math.min(1, this.hospitalFade + dt * 1.45);
      if (this.emsTimer <= 0) {
        this.player.x = HOSPITAL_DOOR_POS.x;
        this.player.y = HOSPITAL_DOOR_POS.y;
        this.player.angle = Math.PI / 2;
        this.player.health = this.player.maxHealth;
        this.player.downed = false;
        this.player.underCarId = null;
        this.player.invulnTimer = 2.6;
        this.camX = this.player.x;
        this.camY = this.player.y;
        if (this.save.cash >= 100) this.save.cash -= 100;
        persistSaveData(this.save);
        if (this.emsAmbulanceId) {
          const idx = this.vehicles.findIndex((v) => v.id === this.emsAmbulanceId);
          if (idx >= 0) this.vehicles.splice(idx, 1);
          this.emsAmbulanceId = null;
        }
        this.emsState = 'waking_up';
        this.emsTimer = 1.1;
        this.showToast('Discharged from City General Hospital (-$100)', '#4ADE80');
      }
      return;
    }

    if (this.emsState === 'waking_up') {
      this.hospitalFade = Math.max(0, this.hospitalFade - dt * 1.3);
      if (this.hospitalFade <= 0 || this.emsTimer <= 0) {
        this.hospitalFade = 0;
        this.emsState = 'none';
      }
    }
  }

  private updateFriendCompanion(dt: number): void {
    const f = this.friendCompanion;
    if (!f) return;
    if (this.player.insideStoreId) return;
    const d = dist(f.x, f.y, this.player.x, this.player.y);
    if (d > 58) {
      const spd = d > 220 ? 295 : 195;
      f.angle = this.moveTowardAvoidingBuildings(f, this.player.x, this.player.y, spd, 14, dt);
      f.walkCycle += dt * 10;
    }
    f.chatTimer -= dt;
    if (f.chatTimer <= 0) {
      f.chatTimer = 9 + Math.random() * 5;
      if (dist(f.x, f.y, FOOD_STORE_POS.x, FOOD_STORE_POS.y) < 160) {
        this.addSpeechBubble(f.x, f.y - 24, 'Food smells fire! Walk in!', '#FDE047');
        this.sound.speak('Food!', 'civilian');
      } else if (f.targetFood) {
        this.addSpeechBubble(f.x, f.y - 24, 'Follow me to Bavon Burger!', '#4CD6C8');
        this.sound.speak('Follow me!', 'civilian');
      } else {
        this.addSpeechBubble(f.x, f.y - 24, 'Rolling with you, bro!', '#FEF3C7');
      }
    }
  }

  private updateAmbulance(dt: number): void {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const amb = this.vehicles[i];
      // CRITICAL FIX: Never let the ambient ambulance AI fight the active EMS rescue sequence!
      if (amb.driver !== 'ambulance' || amb.destroyed || amb.id === this.emsAmbulanceId) continue;
      amb.sirenPhase += dt * 13;
      amb.rescueTimer = (amb.rescueTimer || 12) - dt;
      const target = amb.rescueTargetPos || { x: this.player.x, y: this.player.y };
      const d = dist(amb.x, amb.y, target.x, target.y);

      if (d > 92 && amb.rescueTimer > 4) {
        this.steerVehicleAvoidingBuildings(amb, target.x, target.y, 265, dt);
      } else {
        amb.speed *= Math.exp(-dt * 5);
        amb.vx = Math.cos(amb.angle) * amb.speed;
        amb.vy = Math.sin(amb.angle) * amb.speed;
        if (dist(this.player.x, this.player.y, amb.x, amb.y) < 120 && this.player.health < this.player.maxHealth) {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + dt * 26);
          if (Math.random() < 0.14) this.spawnFloatingText(this.player.x, this.player.y - 24, '+HEAL', '#4ADE80', 0.95);
        }
        if (amb.rescueTimer <= 0) {
          this.vehicles.splice(i, 1);
        }
      }
    }
  }

  private updatePolice(dt: number): void {
    const policeCars = this.vehicles.filter((v) => v.driver === 'police' && !v.destroyed);
    const maxChasing = this.wanted === 1 ? 1 : this.wanted === 2 ? 2 : this.wanted >= 3 ? Math.min(4, this.wanted) : 0;

    const sorted = [...policeCars].sort(
      (a, b) => dist(a.x, a.y, this.player.x, this.player.y) - dist(b.x, b.y, this.player.x, this.player.y),
    );
    const chasingIds = new Set(sorted.slice(0, maxChasing).map((v) => v.id));

    if (this.wanted >= 2 && policeCars.length < maxChasing && this.mode === 'PLAYING') {
      this.policeSpawnTimer += dt;
      if (this.policeSpawnTimer > 3.0) {
        this.policeSpawnTimer = 0;
        const angle = Math.random() * Math.PI * 2;
        const sx = clamp(this.player.x + Math.cos(angle) * 680, 220, 2320);
        const sy = clamp(this.player.y + Math.sin(angle) * 620, 220, 2400);
        const cop = this.spawnVehicle('police', sx, sy, 0, '#18202D', 'police', false, true);
        this.pushOutOfBuildings(cop, 28);
      }
    }

    for (const v of policeCars) {
      // Special: chasing a reckless traffic vehicle that hit the player!
      if (v.chaseTargetVehicleId) {
        const suspect = this.vehicles.find((c) => c.id === v.chaseTargetVehicleId && !c.destroyed);
        if (!suspect || dist(v.x, v.y, suspect.x, suspect.y) > 1200) {
          v.chaseTargetVehicleId = undefined;
        } else {
          v.sirenPhase += dt * 12;
          const ang = Math.atan2(suspect.y - v.y, suspect.x - v.x);
          v.angle += angleDiff(v.angle, ang) * Math.min(1, dt * 3.8);
          v.speed = Math.min(285, v.speed + 260 * dt);
          v.vx = Math.cos(v.angle) * v.speed;
          v.vy = Math.sin(v.angle) * v.speed;
          v.x = clamp(v.x + v.vx * dt, 80, SHORE_X - 45);
          v.y = clamp(v.y + v.vy * dt, 80, WORLD_HEIGHT - 80);
          if (dist(v.x, v.y, suspect.x, suspect.y) < 55) {
            suspect.speed *= 0.2;
            v.chaseTargetVehicleId = undefined;
            this.sayAt(v.x, v.y - 30, 'Suspect stopped!', 'police', '#93C5FD');
          }
          continue;
        }
      }

      const isChasing = chasingIds.has(v.id);
      if (!isChasing) {
        const dir = v.laneDir || { x: 1, y: 0 };
        v.speed += (120 - v.speed) * Math.min(1, dt * 2.5);
        v.vx = dir.x * v.speed;
        v.vy = dir.y * v.speed;
        v.angle = Math.atan2(dir.y, dir.x);
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        if (dir.x > 0 && v.x > 3620) v.x = 200;
        if (dir.x < 0 && v.x < 200) v.x = 3620;
        if (dir.y > 0 && v.y > 3380) v.y = 220;
        if (dir.y < 0 && v.y < 220) v.y = 3380;
        if (v.officerOut) v.officerOut = false;
        continue;
      }

      v.sirenPhase += dt * 11;
      const dx = this.player.x - v.x;
      const dy = this.player.y - v.y;
      const d = Math.hypot(dx, dy);
      if (d < 540) this.lastSeenByPoliceTimer = 0;

      if (this.wanted >= 3 && this.player.vehicleId && d < 390) {
        v.pullOverShoutTimer -= dt;
        if (v.pullOverShoutTimer <= 0) {
          v.pullOverShoutTimer = 5.5;
          this.sayAt(v.x, v.y - 32, PULL_OVER_LINES[Math.floor(Math.random() * PULL_OVER_LINES.length)], 'police', '#93C5FD', true);
        }
      }

      const stopRadius = this.player.vehicleId ? 132 : 115;
      const playerCar = this.player.vehicleId ? this.vehicles.find((c) => c.id === this.player.vehicleId) : null;
      const playerCarSlow = !playerCar || Math.abs(playerCar.speed) < 150;

      if (d < stopRadius || v.officerOut) {
        v.speed *= Math.exp(-dt * 6.5);
        v.vx = Math.cos(v.angle) * v.speed;
        v.vy = Math.sin(v.angle) * v.speed;

        // Officer gets out EVEN while player is still inside a slow/stopped car to pull out & TACKLE!
        if (!v.officerOut && v.speed < 60 && playerCarSlow) {
          v.officerOut = true;
          v.doorOpen = 1;
          const sideA = v.angle - Math.PI / 2;
          const ox = v.x + Math.cos(sideA) * 32;
          const oy = v.y + Math.sin(sideA) * 32;
          const officer: Ped = {
            id: `cop_${this.idSeq++}`,
            x: ox,
            y: oy,
            vx: 0,
            vy: 0,
            angle: Math.atan2(this.player.y - oy, this.player.x - ox),
            role: 'police',
            shirtColor: '#1E3A8A',
            skinColor: PED_SKINS[Math.floor(Math.random() * PED_SKINS.length)],
            hairColor: '#1C1917',
            health: 80,
            maxHealth: 80,
            walkCycle: 0,
            speed: this.wanted === 1 ? 162 : 194,
            state: 'arrest',
            stateTimer: 0,
            fireCooldown: 1.2,
            homeVehicleId: v.id,
            hitFlash: 0,
            deathTimer: 0,
          };
          this.peds.push(officer);
          this.sound.playCarDoor();
          this.say(officer, playerCar ? 'Step out now!' : 'Stop! Under arrest!', 'police', true);
        }
        continue;
      }

      const chaseSpeed = this.wanted === 1 ? 235 : this.wanted === 2 ? 295 : clamp(325 + this.wanted * 24, 325, 425);
      this.steerVehicleAvoidingBuildings(v, this.player.x, this.player.y, chaseSpeed, dt);
    }
  }

  private updateVehicleCollisions(dt: number): void {
    void dt;
    const len = this.vehicles.length;
    for (let i = 0; i < len; i++) {
      const a = this.vehicles[i];
      if (a.destroyed || a.airZ > 24) continue;
      for (let j = i + 1; j < len; j++) {
        const b = this.vehicles[j];
        if (b.destroyed || b.airZ > 24) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = 42;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < minDist) {
          const nx = dx / d;
          const ny = dy / d;
          const overlap = (minDist - d) * 0.52;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const relVx = b.vx - a.vx;
          const relVy = b.vy - a.vy;
          const impact = -(relVx * nx + relVy * ny);
          if (impact > 18) {
            const impulse = impact * 0.55;
            a.vx -= nx * impulse;
            a.vy -= ny * impulse;
            b.vx += nx * impulse;
            b.vy += ny * impulse;

            const hitX = (a.x + b.x) / 2;
            const hitY = (a.y + b.y) / 2;
            const norm = clamp(impact / 380, 0.2, 1);

            if (a.driver === 'player' || b.driver === 'player') {
              this.sound.playCrash(norm);
              this.shake = Math.max(this.shake, norm * 8);
              this.applySoftBodyDent(a, hitX, hitY, norm);
              this.applySoftBodyDent(b, hitX, hitY, norm);
              this.spawnBurst(hitX, hitY, '#FDE047', 6, 'spark');
              if ((a.driver === 'police' || b.driver === 'police') && impact > 90) {
                this.addWantedHeat(65);
              } else if (impact > 175) {
                this.addWantedHeat(16);
              }
            }
          }
        }
      }

      // ANY moving car (Police, Traffic, OR Ambulance) hitting YOU puts you UNDER the car & triggers EMS Stretcher rescue!
      if (
        !this.player.vehicleId &&
        !this.player.hijack &&
        this.emsState === 'none' &&
        this.player.jumpZ < 8 &&
        (a.driver === 'traffic' || a.driver === 'police' || a.driver === 'ambulance') &&
        Math.hypot(a.vx, a.vy) > 65
      ) {
        if (dist(this.player.x, this.player.y, a.x, a.y) < 34 && this.player.invulnTimer <= 0) {
          this.applySoftBodyDent(a, this.player.x, this.player.y, 0.65);
          this.player.underCarId = a.id;
          this.player.invulnTimer = 2.0;
          this.triggerEmsRescue(a);
        }
      }
    }
  }

  private updatePeds(dt: number): void {
    const playerCar = this.player.vehicleId
      ? this.vehicles.find((v) => v.id === this.player.vehicleId) || null
      : null;
    let beingArrested = false;

    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i];
      if (p.hitFlash > 0) p.hitFlash -= dt * 4;
      if (p.state === 'dead') {
        p.deathTimer -= dt;
        if (p.deathTimer <= 0) this.peds.splice(i, 1);
        continue;
      }

      if (p.state === 'stunned') {
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) p.state = p.role === 'police' ? 'arrest' : 'flee';
        continue;
      }

      if (p.role === 'swimmer' && p.swimCenter) {
        p.swimPhase = (p.swimPhase || 0) + dt * 0.65;
        const tx = p.swimCenter.x + Math.cos(p.swimPhase) * 28;
        const ty = p.swimCenter.y + Math.sin(p.swimPhase * 1.4) * 38;
        p.angle = Math.atan2(ty - p.y, tx - p.x);
        p.x = tx;
        p.y = ty;
        p.walkCycle += dt * 6.5;
        if (this.save.graphicsQuality === 'ultra' && Math.random() < 0.14) this.spawnWake(p.x, p.y, 10);
        continue;
      }

      if (playerCar && playerCar.airZ < 16 && Math.hypot(playerCar.vx, playerCar.vy) > 105) {
        if (dist(p.x, p.y, playerCar.x, playerCar.y) < 30) {
          this.killPed(p, true);
          this.shake = Math.max(this.shake, 4.5);
          this.sound.playCrash(0.45);
          continue;
        }
      }

      if (p.role === 'police') {
        if (this.wanted <= 0) {
          if (p.homeVehicleId) {
            const car = this.vehicles.find((v) => v.id === p.homeVehicleId);
            if (car) car.officerOut = false;
          }
          this.peds.splice(i, 1);
          continue;
        }
        const d = dist(p.x, p.y, this.player.x, this.player.y);
        p.angle = Math.atan2(this.player.y - p.y, this.player.x - p.x);
        if (d < 460) this.lastSeenByPoliceTimer = 0;

        // If player is STILL IN A CAR and police reaches the door -> yank out & TACKLE to the ground!
        if (playerCar && d < 62 && Math.abs(playerCar.speed) < 165) {
          playerCar.driver = 'none';
          playerCar.doorOpen = 1;
          playerCar.speed = 0;
          playerCar.vx = 0;
          playerCar.vy = 0;
          const sideA = playerCar.angle - Math.PI / 2;
          this.player.vehicleId = null;
          this.player.x = playerCar.x + Math.cos(sideA) * 38;
          this.player.y = playerCar.y + Math.sin(sideA) * 38;
          this.player.tackledTimer = 1.6;
          this.sound.playPunch();
          this.shake = Math.max(this.shake, 9);
          this.say(p, 'Pulled out! On the ground!', 'police', true);
          this.showToast('Tackled by Officer! Punch to break free!', '#EF4444');
        }

        if (!this.player.vehicleId) {
          if (d > 26) {
            p.angle = this.moveTowardAvoidingBuildings(p, this.player.x, this.player.y, p.speed, 14, dt);
            p.walkCycle += dt * 11;
          }
          if (d < 48) {
            beingArrested = true;
            if (this.player.tackledTimer <= 0 && d < 36) {
              this.player.tackledTimer = 0.8;
              this.shake = Math.max(this.shake, 5);
              this.say(p, 'Tackled! Stop resisting!', 'police');
            }
            this.player.arrestProgress = Math.min(1, this.player.arrestProgress + dt * 0.45);
            if (this.player.arrestProgress >= 1) {
              this.triggerBusted();
              return;
            }
          } else if (this.wanted >= 3 && d < 320) {
            p.fireCooldown -= dt;
            if (p.fireCooldown <= 0) {
              p.fireCooldown = 1.2;
              this.spawnEnemyBullet(p.x, p.y, this.player.x, this.player.y, 7);
            }
          }
        } else {
          p.angle = this.moveTowardAvoidingBuildings(p, this.player.x, this.player.y, p.speed * 0.82, 14, dt);
          p.walkCycle += dt * 9.5;
        }
        this.pushOutOfBuildings(p, 14);
        continue;
      }

      if (p.role === 'rival') {
        const d = dist(p.x, p.y, this.player.x, this.player.y);
        if (d > 175 && d < 620) {
          p.angle = this.moveTowardAvoidingBuildings(p, this.player.x, this.player.y, p.speed, 14, dt);
          p.walkCycle += dt * 9;
        } else {
          p.angle = Math.atan2(this.player.y - p.y, this.player.x - p.x);
        }
        p.fireCooldown -= dt;
        if (d < 420 && p.fireCooldown <= 0 && this.mode === 'PLAYING') {
          p.fireCooldown = 1.05;
          this.spawnEnemyBullet(p.x, p.y, this.player.x, this.player.y, 7);
        }
        this.pushOutOfBuildings(p, 14);
        continue;
      }

      if (p.role === 'beachgoer' && p.state !== 'flee') continue;

      if (p.state === 'flee') {
        const away = Math.atan2(p.y - this.player.y, p.x - this.player.x);
        p.angle += angleDiff(p.angle, away) * Math.min(1, dt * 8);
        p.x += Math.cos(p.angle) * p.speed * 2.1 * dt;
        p.y += Math.sin(p.angle) * p.speed * 2.1 * dt;
        p.walkCycle += dt * 13;
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) p.state = 'walk';
      } else {
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.stateTimer = 2.2 + Math.random() * 3.5;
          p.angle += (Math.random() - 0.5) * 1.9;
        }
        p.x += Math.cos(p.angle) * p.speed * dt;
        p.y += Math.sin(p.angle) * p.speed * dt;
        p.walkCycle += dt * 5.2;
      }

      const shore = getShoreXAt(p.y) - 24;
      if (p.x > shore && !isOnPier(p.x, p.y)) {
        p.x = shore;
        p.angle = Math.PI - p.angle;
      }
      p.x = clamp(p.x, 120, WORLD_WIDTH - 200);
      p.y = clamp(p.y, 180, WORLD_HEIGHT - 160);
      this.pushOutOfBuildings(p, 14);
    }

    if (!beingArrested) {
      this.player.arrestProgress = Math.max(0, this.player.arrestProgress - dt * 0.55);
    }
  }

  private triggerBusted(): void {
    this.wastedReason = 'Tackled & Arrested by VCPD';
    this.player.arrestProgress = 0;
    this.player.tackledTimer = 0;
    this.mode = 'BUSTED';
    this.sound.playBusted();
    this.pushHudSnapshot();
  }

  private tryFire(): void {
    if (this.player.fireCooldown > 0 || this.mode !== 'PLAYING') return;
    const w = WEAPON_SPECS[this.player.weapon];
    if (w.id === 'fists') {
      this.triggerPunch();
      return;
    }

    const rate = Math.max(0.07, w.fireRate - this.save.upgrades.weapon * 0.015);
    const dmg = w.damage + this.save.upgrades.weapon * 6;
    this.player.fireCooldown = rate;

    let aimAngle = this.player.angle;
    let bestTarget: Vec2 | null = null;
    let bestScore = w.range;

    for (const p of this.peds) {
      if (p.state === 'dead') continue;
      const d = dist(this.player.x, this.player.y, p.x, p.y);
      if (d > w.range) continue;
      const score = p.role === 'rival' ? d * 0.45 : p.role === 'police' ? d * 0.7 : d * 1.25;
      if (score < bestScore) {
        bestScore = score;
        bestTarget = { x: p.x, y: p.y };
      }
    }
    if (!bestTarget) {
      for (const v of this.vehicles) {
        if (v.driver === 'police' && !v.destroyed) {
          const d = dist(this.player.x, this.player.y, v.x, v.y);
          if (d < w.range && d < bestScore) {
            bestScore = d;
            bestTarget = { x: v.x, y: v.y };
          }
        }
      }
    }

    if (this.mouseActive && !this.player.vehicleId) {
      const mw = this.getMouseWorldPos();
      aimAngle = Math.atan2(mw.y - this.player.y, mw.x - this.player.x);
      this.player.angle = aimAngle;
    } else if (bestTarget) {
      aimAngle = Math.atan2(bestTarget.y - this.player.y, bestTarget.x - this.player.x);
      if (!this.player.vehicleId) this.player.angle = aimAngle;
    }

    const muzzleX = this.player.x + Math.cos(aimAngle) * 20;
    const muzzleY = this.player.y + Math.sin(aimAngle) * 20;

    for (let i = 0; i < w.pellets; i++) {
      const a = aimAngle + (Math.random() - 0.5) * w.spread;
      this.projectiles.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * w.bulletSpeed,
        vy: Math.sin(a) * w.bulletSpeed,
        owner: 'player',
        damage: dmg,
        life: w.range / w.bulletSpeed,
        color: w.color,
      });
    }

    this.sound.playShot(w.id);
    this.shake = Math.max(this.shake, w.id === 'shotgun' ? 6 : 2.5);
    this.spawnBurst(muzzleX, muzzleY, w.color, w.id === 'shotgun' ? 7 : 3, 'spark');
    // Ejected brass shell casing!
    const ejectA = aimAngle + Math.PI * 0.55 + (Math.random() - 0.5) * 0.4;
    this.particles.push({
      x: this.player.x + Math.cos(aimAngle) * 8,
      y: this.player.y + Math.sin(aimAngle) * 8,
      vx: Math.cos(ejectA) * (65 + Math.random() * 45),
      vy: Math.sin(ejectA) * (65 + Math.random() * 45),
      size: 2.5,
      endSize: 2,
      alpha: 0.95,
      life: 0.48,
      maxLife: 0.48,
      color: '#FACC15',
      kind: 'glass',
    });
    this.addWantedHeat(14);
  }

  private spawnEnemyBullet(sx: number, sy: number, tx: number, ty: number, damage: number): void {
    const base = Math.atan2(ty - sy, tx - sx);
    const a = base + (Math.random() - 0.5) * 0.18;
    this.projectiles.push({
      x: sx + Math.cos(a) * 18,
      y: sy + Math.sin(a) * 18,
      vx: Math.cos(a) * 600,
      vy: Math.sin(a) * 600,
      owner: 'enemy',
      damage,
      life: 0.9,
      color: '#FF5A4E',
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (BUILDINGS.some((bld) => b.x >= bld.x && b.x <= bld.x + bld.w && b.y >= bld.y && b.y <= bld.y + bld.h)) {
        this.spawnBurst(b.x, b.y, '#FDE047', 3, 'spark');
        this.projectiles.splice(i, 1);
        continue;
      }

      if (b.owner === 'player') {
        let hit = false;
        for (const p of this.peds) {
          if (p.state === 'dead') continue;
          if (dist(b.x, b.y, p.x, p.y) < 18) {
            p.health -= b.damage;
            p.hitFlash = 1;
            this.spawnBurst(b.x, b.y, '#FF5A4E', 6, 'impact');
            if (p.health <= 0) this.killPed(p, false);
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (const v of this.vehicles) {
            if (v.driver === 'player' || v.destroyed) continue;
            if (dist(b.x, b.y, v.x, v.y) < 28) {
              v.damageFlash = 1;
              this.damageVehicle(v, b.damage * 0.7);
              this.spawnBurst(b.x, b.y, '#FDE047', 4, 'spark');
              if (v.driver === 'police') this.addWantedHeat(22);
              hit = true;
              break;
            }
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      } else if (dist(b.x, b.y, this.player.x, this.player.y) < 22) {
        if (this.player.vehicleId) {
          const v = this.vehicles.find((car) => car.id === this.player.vehicleId);
          if (v) this.damageVehicle(v, b.damage * 0.65);
        } else {
          this.damagePlayer(b.damage, 'Down in Crossfire');
        }
        this.projectiles.splice(i, 1);
      }
    }
  }

  private killPed(p: Ped, byCar: boolean): void {
    if (p.state === 'dead') return;
    p.state = 'dead';
    p.deathTimer = 4.5;
    this.spawnBurst(p.x, p.y, '#EF4444', 10, 'impact');
    this.shake = Math.max(this.shake, 4);

    if (p.role === 'rival') {
      this.awardCash(350);
      this.spawnFloatingText(p.x, p.y - 16, '+$350', '#4ADE80', 1.1);
      if (this.mission && this.mission.kind === 'rival_takedown') {
        const remaining = this.peds.filter((x) => x.role === 'rival' && x.state !== 'dead').length;
        this.mission.step = Math.min(this.mission.totalSteps, this.mission.totalSteps - remaining + 1);
        if (remaining === 0) this.completeMission();
      }
    } else if (p.role === 'police') {
      this.addWantedHeat(120);
      if (p.homeVehicleId) {
        const car = this.vehicles.find((v) => v.id === p.homeVehicleId);
        if (car) car.officerOut = false;
      }
    } else {
      this.addWantedHeat(byCar ? 55 : 42);
      this.pickups.push({
        id: `drop_${this.idSeq++}`,
        kind: 'cash',
        x: p.x,
        y: p.y,
        value: 80 + Math.floor(Math.random() * 140),
        bobPhase: 0,
        collected: false,
      });
    }
  }

  private damageVehicle(v: Vehicle, amount: number): void {
    if (v.destroyed) return;
    v.health -= amount;
    if (v.health <= 0) {
      v.destroyed = true;
      v.health = 0;
      v.respawnTimer = 18;
      this.spawnBurst(v.x, v.y, '#FF6B35', 22, 'fire');
      this.spawnBurst(v.x, v.y, '#FDE047', 16, 'spark');
      this.shake = Math.max(this.shake, 14);
      this.sound.playCrash(1);
      if (v.driver === 'police') {
        this.awardCash(500);
        this.spawnFloatingText(v.x, v.y - 24, 'PURSUIT DOWN +$500', '#FDE047', 1.15);
      }
      if (v.driver === 'player') {
        this.player.vehicleId = null;
        this.damagePlayer(55, 'Vehicle Wrecked');
      }
    }
  }

  private damagePlayer(amount: number, reason: string): void {
    if (this.player.invulnTimer > 0 || this.mode !== 'PLAYING') return;
    this.player.hitFlash = 1;
    this.shake = Math.max(this.shake, 6);
    if (this.player.armor > 0) {
      const absorb = Math.min(this.player.armor, amount * 0.75);
      this.player.armor -= absorb;
      amount -= absorb;
    }
    this.player.health = Math.max(0, this.player.health - amount);
    if (this.player.health <= 0) {
      this.wastedReason = reason;
      this.mode = 'WASTED';
      this.sound.playWasted();
      this.pushHudSnapshot();
    }
  }

  private updatePickups(dt: number): void {
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      pk.bobPhase += dt * 3.8;
      if (dist(this.player.x, this.player.y, pk.x, pk.y) < 38) {
        pk.collected = true;
        this.sound.playPickup();
        if (pk.kind === 'cash') {
          this.awardCash(pk.value);
          this.spawnFloatingText(pk.x, pk.y - 16, `+$${pk.value}`, '#4ADE80', 1.05);
        } else if (pk.kind === 'health') {
          this.player.health = Math.min(this.player.maxHealth, this.player.health + pk.value);
          this.spawnFloatingText(pk.x, pk.y - 16, `+${pk.value} HP`, '#FB7185', 1.05);
        } else if (pk.kind === 'armor') {
          this.player.armor = Math.min(this.player.maxArmor, this.player.armor + pk.value);
          this.spawnFloatingText(pk.x, pk.y - 16, `+${pk.value} ARMOR`, '#38BDF8', 1.05);
        } else if (pk.kind === 'briefcase' && pk.isMission && this.mission?.kind === 'package_drop') {
          this.mission.stage = 'deliver';
          this.mission.step = 2;
          this.mission.target = { x: 2220, y: 1920 };
          this.mission.subtitle = 'Escape to Pier';
          this.addWantedHeat(160);
          this.showToast('Got the drop! Escape to the Pier!', '#FF5A4E');
        }
        this.spawnBurst(pk.x, pk.y, pk.kind === 'armor' ? '#38BDF8' : '#4ADE80', 10, 'spark');
      }
    }
  }

  private updateMission(dt: number): void {
    if (!this.mission) {
      this.nextMissionCooldown -= dt;
      if (this.nextMissionCooldown <= 0) this.startNextMission();
      return;
    }

    this.mission.timeLeft -= dt;
    if (this.mission.timeLeft <= 0) {
      this.showToast('Mission Timed Out', '#EF4444');
      this.mission = null;
      this.nextMissionCooldown = 3.5;
      return;
    }

    if (this.mission.kind === 'checkpoint_dash' && this.mission.checkpoints) {
      const target = this.mission.checkpoints[this.mission.step - 1];
      this.mission.target = target;
      if (dist(this.player.x, this.player.y, target.x, target.y) < 76) {
        this.sound.playPickup();
        this.spawnBurst(target.x, target.y, '#4CD6C8', 14, 'spark');
        if (this.mission.step >= this.mission.checkpoints.length) this.completeMission();
        else {
          this.mission.step++;
          this.mission.timeLeft = Math.min(this.mission.maxTime, this.mission.timeLeft + 10);
          this.spawnFloatingText(target.x, target.y - 24, `GATE ${this.mission.step - 1}/${this.mission.checkpoints.length}`, '#4CD6C8', 1.15);
        }
      }
    } else if (this.mission.kind === 'package_drop' && this.mission.stage === 'deliver') {
      if (dist(this.player.x, this.player.y, this.mission.target.x, this.mission.target.y) < 88) this.completeMission();
    } else if (this.mission.kind === 'exotic_repo') {
      const repoCar = this.vehicles.find((v) => v.id === this.mission?.vehicleId);
      if (repoCar && !repoCar.destroyed) {
        if (this.mission.stage === 'pickup') {
          this.mission.target = { x: repoCar.x, y: repoCar.y };
          if (this.player.vehicleId === repoCar.id) {
            this.mission.stage = 'deliver';
            this.mission.step = 2;
            this.mission.target = { x: RESPAWN_GARAGE_POS.x, y: RESPAWN_GARAGE_POS.y };
            this.mission.subtitle = 'Deliver to Respray Garage';
            this.addWantedHeat(130);
            this.showToast('Deliver to Respray Garage!', '#F7B93E');
          }
        } else if (this.player.vehicleId === repoCar.id && dist(repoCar.x, repoCar.y, this.mission.target.x, this.mission.target.y) < 92) {
          this.completeMission();
        }
      }
    } else if (this.mission.kind === 'rival_takedown') {
      const aliveRival = this.peds.find((p) => p.role === 'rival' && p.state !== 'dead');
      if (aliveRival) this.mission.target = { x: aliveRival.x, y: aliveRival.y };
    }
  }

  private completeMission(): void {
    if (!this.mission) return;
    const reward = this.mission.reward;
    this.awardCash(reward);
    this.save.missionsCompleted++;
    persistSaveData(this.save);
    this.sound.playMissionComplete();
    this.spawnFloatingText(this.player.x, this.player.y - 30, `PASSED +$${reward}`, '#FDE047', 1.3);
    this.showToast(`${this.mission.title} Passed · +$${reward}`, '#4ADE80');
    this.spawnBurst(this.player.x, this.player.y, '#FDE047', 22, 'confetti');
    this.mission = null;
    this.nextMissionCooldown = 4.5;
  }

  private addWantedHeat(amount: number): void {
    this.wantedHeat = clamp(this.wantedHeat + amount, 0, 520);
    const stars = this.wantedHeat >= 420 ? 5 : this.wantedHeat >= 310 ? 4 : this.wantedHeat >= 210 ? 3 : this.wantedHeat >= 120 ? 2 : this.wantedHeat >= 30 ? 1 : 0;
    if (stars > this.wanted) this.wanted = stars;
    this.lastSeenByPoliceTimer = 0;
  }

  private updateWanted(dt: number): void {
    if (this.wanted <= 0) {
      this.wantedEscapeTimer = 0;
      return;
    }
    this.lastSeenByPoliceTimer += dt;
    const cooldownStart = 3.5;
    const escapeDuration = 10 + this.wanted * 2.5;
    if (this.lastSeenByPoliceTimer > cooldownStart) {
      this.wantedEscapeTimer = clamp((this.lastSeenByPoliceTimer - cooldownStart) / escapeDuration, 0, 1);
      if (this.wantedEscapeTimer >= 1) {
        if (this.wanted > this.save.maxWantedSurvived) {
          this.save.maxWantedSurvived = this.wanted;
          persistSaveData(this.save);
        }
        this.wanted = 0;
        this.wantedHeat = 0;
        this.wantedEscapeTimer = 0;
        this.player.arrestProgress = 0;
        this.showToast('Heat Cleared · Escaped!', '#4CD6C8');
        this.awardCash(300);
      }
    } else {
      this.wantedEscapeTimer = 0;
    }
  }

  private awardCash(amount: number): void {
    this.save.cash += Math.round(amount);
    if (this.save.cash > this.save.bestCash) this.save.bestCash = this.save.cash;
    persistSaveData(this.save);
  }

  private findNearestEnterableVehicle(): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = 112;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = dist(this.player.x, this.player.y, v.x, v.y);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private findNearbyStoreDoor(): Store | null {
    for (const s of this.stores) {
      if (dist(this.player.x, this.player.y, s.doorX, s.doorY) < 74) return s;
    }
    return null;
  }

  private pushOutOfBuildings(entity: { x: number; y: number }, r: number): boolean {
    let collided = false;
    for (const b of BUILDINGS) {
      const push = rectCirclePush(entity.x, entity.y, r, b.x, b.y, b.w, b.h);
      if (push) {
        entity.x += push.x;
        entity.y += push.y;
        collided = true;
      }
    }
    return collided;
  }

  private hitsBuilding(x: number, y: number, r: number): boolean {
    for (const b of BUILDINGS) {
      if (x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h) return true;
    }
    return false;
  }

  /**
   * Smart corner-sliding steering so NPCs, police, medics, and friends NEVER get pinned on walls!
   */
  private moveTowardAvoidingBuildings(
    entity: { x: number; y: number },
    tx: number,
    ty: number,
    speed: number,
    r: number,
    dt: number,
  ): number {
    const baseAngle = Math.atan2(ty - entity.y, tx - entity.x);
    const probeDist = Math.max(18, speed * dt + 14);
    const offsets = [0, 0.62, -0.62, 1.18, -1.18, 1.72, -1.72, 2.35, -2.35];
    let chosenAngle = baseAngle;

    for (const off of offsets) {
      const a = baseAngle + off;
      const px = entity.x + Math.cos(a) * probeDist;
      const py = entity.y + Math.sin(a) * probeDist;
      if (!this.hitsBuilding(px, py, r)) {
        chosenAngle = a;
        break;
      }
    }

    entity.x = clamp(entity.x + Math.cos(chosenAngle) * speed * dt, 80, WORLD_WIDTH - 90);
    entity.y = clamp(entity.y + Math.sin(chosenAngle) * speed * dt, 80, WORLD_HEIGHT - 90);
    this.pushOutOfBuildings(entity, r);
    return chosenAngle;
  }

  /**
   * Obstacle-avoiding vehicle steering used by Ambulances and chasing Police cruisers.
   */
  private steerVehicleAvoidingBuildings(v: Vehicle, tx: number, ty: number, maxSpeed: number, dt: number): void {
    const baseAngle = Math.atan2(ty - v.y, tx - v.x);
    const look = clamp(v.speed * 0.42 + 48, 56, 130);
    const offsets = [0, 0.45, -0.45, 0.9, -0.9, 1.38, -1.38];
    let chosen = baseAngle;
    for (const off of offsets) {
      const a = baseAngle + off;
      const px = v.x + Math.cos(a) * look;
      const py = v.y + Math.sin(a) * look;
      if (!this.hitsBuilding(px, py, 26)) {
        chosen = a;
        break;
      }
    }
    v.angle += angleDiff(v.angle, chosen) * Math.min(1, dt * 4.4);
    v.speed += (maxSpeed - v.speed) * Math.min(1, dt * 3.0);
    v.vx = Math.cos(v.angle) * v.speed;
    v.vy = Math.sin(v.angle) * v.speed;
    v.x = clamp(v.x + v.vx * dt, 80, SHORE_X - 45);
    v.y = clamp(v.y + v.vy * dt, 80, WORLD_HEIGHT - 80);
    this.resolveVehicleBuildingCollision(v);
  }

  private resolveVehicleBuildingCollision(v: Vehicle): Vec2 | null {
    const r = VEHICLE_SPECS[v.kind].width * 0.62;
    let hitPt: Vec2 | null = null;
    for (const b of BUILDINGS) {
      const push = rectCirclePush(v.x, v.y, r, b.x, b.y, b.w, b.h);
      if (push) {
        hitPt = { x: v.x - push.x * 2, y: v.y - push.y * 2 };
        v.x += push.x;
        v.y += push.y;
        const len = Math.hypot(push.x, push.y);
        if (len > 0.01) {
          const nx = push.x / len;
          const ny = push.y / len;
          const dot = v.vx * nx + v.vy * ny;
          if (dot < 0) {
            v.vx -= nx * dot * 1.35;
            v.vy -= ny * dot * 1.35;
            v.vx *= 0.72;
            v.vy *= 0.72;
          }
        }
      }
    }
    return hitPt;
  }

  private addTireMark(x1: number, y1: number, x2: number, y2: number, color: string, width: number): void {
    this.tireMarks.push({ x1, y1, x2, y2, alpha: 1, width, color });
    if (this.tireMarks.length > (this.save.graphicsQuality === 'low' ? 70 : 260)) this.tireMarks.shift();
  }

  private spawnWake(x: number, y: number, size: number): void {
    this.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 18,
      vy: (Math.random() - 0.5) * 18,
      size,
      endSize: size * 2.5,
      alpha: 0.48,
      life: 0.65,
      maxLife: 0.65,
      color: '#FFFFFF',
      kind: 'wake',
    });
  }

  private spawnGlassBurst(x: number, y: number): void {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 3,
        endSize: 1.5,
        alpha: 0.95,
        life: 0.55 + Math.random() * 0.25,
        maxLife: 0.8,
        color: i % 2 === 0 ? '#E0F2FE' : '#7DD3FC',
        kind: 'glass',
      });
    }
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']): void {
    const cap = this.save.graphicsQuality === 'low' ? Math.max(3, Math.floor(count * 0.5)) : count;
    for (let i = 0; i < cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * (kind === 'fire' ? 140 : 190);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: kind === 'fire' ? 14 : kind === 'confetti' || kind === 'cash' ? 7 : kind === 'impact' ? 6 : 4,
        endSize: kind === 'fire' ? 32 : 1,
        alpha: 0.95,
        life: 0.25 + Math.random() * 0.4,
        maxLife: 0.65,
        color,
        kind,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({ x, y, vy: -42, text, color, life: 1.4, maxLife: 1.4, scale });
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.exp(-dt * 4);
      pt.vy *= Math.exp(-dt * 4);
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateSpeechBubbles(dt: number): void {
    for (let i = this.speechBubbles.length - 1; i >= 0; i--) {
      const sb = this.speechBubbles[i];
      if (sb.followId) {
        const ped = this.peds.find((p) => p.id === sb.followId);
        if (ped) {
          sb.x = ped.x;
          sb.y = ped.y - 26;
        }
      }
      sb.life -= dt;
      if (sb.life <= 0) this.speechBubbles.splice(i, 1);
    }
  }

  private showToast(text: string, accent?: string): void {
    this.toast = { id: this.toastSeq++, text, accent, timer: 2.6 };
  }

  // ===================== RENDERING =====================
  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);
    ctx.imageSmoothingEnabled = this.save.graphicsQuality !== 'low';

    if (this.player.insideStoreId) {
      const store = this.stores.find((s) => s.id === this.player.insideStoreId);
      if (store) {
        this.renderStoreInterior(ctx, store);
        return;
      }
    }

    const q = this.save.graphicsQuality;
    const theme = CITY_THEMES[this.save.cityId];
    const darkness = this.getDarkness();

    ctx.fillStyle = theme.groundColor;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake;

    ctx.save();
    ctx.translate(this.viewW / 2 + sx, this.viewH / 2 + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    const halfW = this.viewW / (2 * this.camZoom) + 220;
    const halfH = this.viewH / (2 * this.camZoom) + 220;
    const minX = this.camX - halfW;
    const maxX = this.camX + halfW;
    const minY = this.camY - halfH;
    const maxY = this.camY + halfH;

    this.drawGroundAndOcean(ctx, minY, maxY, q, theme);
    this.drawRoads(ctx, q, theme);
    this.drawParkAndProps(ctx, minX, maxX, minY, maxY, q, theme);
    this.drawTireMarks(ctx);
    this.drawJumpRamps(ctx);
    this.drawStoreDoors(ctx);
    this.drawMissionMarkers(ctx);
    this.drawGarageZone(ctx);
    this.drawPickups(ctx);

    this.drawPeds(ctx, minX, maxX, minY, maxY, q);
    this.drawFriendCompanion(ctx);
    this.drawRemotePlayers(ctx);
    // Draw player UNDER cars whenever knocked under a vehicle or downed!
    if (!this.player.vehicleId && (this.player.underCarId || this.player.downed)) {
      this.drawPlayer(ctx, q);
    }
    this.drawVehicles(ctx, minX, maxX, minY, maxY, false, q);
    if (!this.player.vehicleId && !this.player.underCarId && !this.player.downed) {
      this.drawPlayer(ctx, q);
    }
    this.drawEmsMedicAndStretcher(ctx);
    this.drawProjectiles(ctx);
    this.drawParticles(ctx);

    this.drawVehicles(ctx, minX, maxX, minY, maxY, true, q);
    this.drawTrafficLights(ctx, minX, maxX, minY, maxY);
    this.drawBuildings(ctx, minX, maxX, minY, maxY, q, theme, darkness);
    this.drawPalms(ctx, minX, maxX, minY, maxY, q);
    this.drawSeagulls(ctx, minX, maxX, minY, maxY);

    // Dashed amber GPS line to Bavon Burger when hanging out with a friend!
    if (this.friendCompanion?.targetFood && !this.player.insideStoreId) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -this.worldTime * 42;
      ctx.beginPath();
      ctx.moveTo(this.player.x, this.player.y);
      ctx.lineTo(FOOD_STORE_POS.x, FOOD_STORE_POS.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (darkness > 0.14 && q !== 'low') {
      this.drawDynamicLights(ctx, minX, maxX, minY, maxY, darkness);
    }

    this.drawSpeechBubbles(ctx);
    this.drawFloatingTexts(ctx);
    ctx.restore();

    if (q !== 'low') {
      this.drawAtmosphereOverlay(ctx, theme, darkness);
    }

    // Sleek PC mouse aiming crosshair when armed
    if (this.mouseActive && this.mode === 'PLAYING' && this.player.weapon !== 'fists' && !this.player.insideStoreId) {
      ctx.save();
      ctx.translate(this.mouseScreenX, this.mouseScreenY);
      ctx.strokeStyle = this.mouseRightHeld ? '#FF5A4E' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, this.mouseRightHeld ? 9 : 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(-7, 0);
      ctx.moveTo(7, 0);
      ctx.lineTo(16, 0);
      ctx.moveTo(0, -16);
      ctx.lineTo(0, -7);
      ctx.moveTo(0, 7);
      ctx.lineTo(0, 16);
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawSeagulls(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const sg of this.seagulls) {
      if (sg.x < minX - 40 || sg.x > maxX + 40 || sg.y < minY - 40 || sg.y > maxY + 40) continue;
      const flap = Math.sin(sg.phase) * 5.5;
      ctx.save();
      ctx.translate(sg.x, sg.y);
      ctx.rotate(Math.atan2(sg.vy, sg.vx));
      ctx.beginPath();
      ctx.moveTo(-4, -9 - flap * 0.4);
      ctx.quadraticCurveTo(2, -4, 0, 0);
      ctx.quadraticCurveTo(2, 4, -4, 9 + flap * 0.4);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private renderStoreInterior(ctx: CanvasRenderingContext2D, store: Store): void {
    ctx.fillStyle = '#0F0D14';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(this.viewW / 2, this.viewH / 2);
    const scale = Math.min(this.viewW / 440, this.viewH / 460, 1.45);
    ctx.scale(scale, scale);

    ctx.fillStyle = store.floorColor;
    ctx.fillRect(-180, -165, 360, 345);
    ctx.fillStyle = 'rgba(0,0,0,0.045)';
    for (let x = -180; x < 180; x += 36) {
      for (let y = -165; y < 180; y += 36) {
        if ((x + y) % 72 === 0) ctx.fillRect(x, y, 36, 36);
      }
    }

    ctx.fillStyle = '#475569';
    ctx.fillRect(-162, -20, 42, 130);
    ctx.fillRect(120, -20, 42, 130);
    ctx.fillStyle = store.accentColor;
    ctx.fillRect(-156, -10, 30, 18);
    ctx.fillRect(-156, 22, 30, 18);
    ctx.fillRect(126, -10, 30, 18);
    ctx.fillRect(126, 22, 30, 18);

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(-95, -92, 190, 30);
    ctx.fillStyle = store.robbed ? '#64748B' : '#22C55E';
    ctx.fillRect(-20, -86, 40, 18);

    const handsUp = store.robProgress > 0 || store.robbed;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.roundRect(-12, -124, 24, 24, 8);
    ctx.fill();
    ctx.fillStyle = '#E3A97C';
    ctx.beginPath();
    ctx.arc(0, -124, 9, 0, Math.PI * 2);
    ctx.fill();
    if (handsUp) {
      ctx.beginPath();
      ctx.arc(-16, -138 + Math.sin(this.worldTime * 10) * 2, 4.5, 0, Math.PI * 2);
      ctx.arc(16, -138 - Math.sin(this.worldTime * 10) * 2, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#10B981';
    ctx.fillRect(-46, 152, 92, 26);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', 0, 169);

    ctx.strokeStyle = store.accentColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(-180, -165, 360, 345);

    ctx.fillStyle = '#0F172A';
    ctx.font = '900 22px "Big Shoulders Display", sans-serif';
    ctx.fillText(store.name, 0, -142);

    if (store.robProgress > 0 && !store.robbed) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(-70, -48, 140, 12);
      ctx.fillStyle = '#F7B93E';
      ctx.fillRect(-68, -46, 136 * store.robProgress, 8);
    }

    this.drawPlayer(ctx, this.save.graphicsQuality);
    this.drawParticles(ctx);
    this.drawSpeechBubbles(ctx);
    this.drawFloatingTexts(ctx);
    ctx.restore();
  }

  private drawGroundAndOcean(
    ctx: CanvasRenderingContext2D,
    minY: number,
    maxY: number,
    q: GraphicsQuality,
    theme: typeof CITY_THEMES['vice'],
  ): void {
    ctx.fillStyle = theme.groundColor;
    ctx.fillRect(0, 0, BOARDWALK_X + 60, WORLD_HEIGHT);

    ctx.fillStyle = theme.sidewalkColor;
    ctx.fillRect(1080 - ROAD_WIDTH / 2 - 20, 1080 - ROAD_WIDTH / 2 - 20, 660 + ROAD_WIDTH + 40, 660 + ROAD_WIDTH + 40);

    ctx.fillStyle = '#E8DFD3';
    ctx.fillRect(BOARDWALK_X - 24, 0, BEACH_START_X - BOARDWALK_X + 28, WORLD_HEIGHT);

    const sandGrad = ctx.createLinearGradient(BEACH_START_X, 0, SHORE_X + 60, 0);
    sandGrad.addColorStop(0, theme.shoreColor);
    sandGrad.addColorStop(1, theme.shoreColor);
    ctx.fillStyle = sandGrad;
    ctx.fillRect(BEACH_START_X, 0, 380, WORLD_HEIGHT);

    const oceanGrad = ctx.createLinearGradient(SHORE_X - 60, 0, WORLD_WIDTH, 0);
    oceanGrad.addColorStop(0, theme.waterShallow);
    oceanGrad.addColorStop(0.2, theme.waterMid);
    oceanGrad.addColorStop(1, theme.waterDeep);
    ctx.fillStyle = q === 'low' ? theme.waterMid : oceanGrad;
    ctx.beginPath();
    const startY = Math.max(0, Math.floor(minY / 60) * 60 - 60);
    const endY = Math.min(WORLD_HEIGHT, Math.ceil(maxY / 60) * 60 + 60);
    ctx.moveTo(WORLD_WIDTH, startY);
    ctx.lineTo(getShoreXAt(startY), startY);
    for (let y = startY; y <= endY; y += 45) ctx.lineTo(getShoreXAt(y), y);
    ctx.lineTo(WORLD_WIDTH, endY);
    ctx.closePath();
    ctx.fill();

    const waveShift = Math.sin(this.worldTime * 2.1) * 10;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = q === 'low' ? 7 : 10;
    ctx.beginPath();
    for (let y = startY; y <= endY; y += 45) {
      const fx = getShoreXAt(y) + 6 + waveShift;
      if (y === startY) ctx.moveTo(fx, y);
      else ctx.lineTo(fx, y);
    }
    ctx.stroke();

    if (q === 'ultra') {
      ctx.fillStyle = 'rgba(255, 243, 196, 0.45)';
      for (let i = 0; i < 28; i++) {
        const gx = 2820 + ((i * 97 + Math.sin(this.worldTime * 0.7 + i) * 18) % 680);
        const gy = startY + ((i * 173) % Math.max(200, endY - startY));
        const w = 18 + Math.sin(this.worldTime * 3 + i) * 8;
        ctx.fillRect(gx, gy, w, 3);
      }
    }

    if (q !== 'low') {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(PIER_RECT.x + 8, PIER_RECT.y + 12, PIER_RECT.w, PIER_RECT.h);
    }
    ctx.fillStyle = '#9D6E48';
    ctx.fillRect(PIER_RECT.x, PIER_RECT.y, PIER_RECT.w, PIER_RECT.h);
    ctx.strokeStyle = '#F6EFE6';
    ctx.lineWidth = 4;
    ctx.strokeRect(PIER_RECT.x, PIER_RECT.y + 4, PIER_RECT.w - 4, PIER_RECT.h - 8);
  }

  private drawRoads(ctx: CanvasRenderingContext2D, q: GraphicsQuality, theme: typeof CITY_THEMES['vice']): void {
    const hw = ROAD_WIDTH / 2;
    const sw = 20;

    ctx.fillStyle = theme.sidewalkColor;
    for (const vx of V_ROADS) ctx.fillRect(vx - hw - sw, 160, ROAD_WIDTH + sw * 2, 3260);
    for (const hy of H_ROADS) ctx.fillRect(160, hy - hw - sw, 3520, ROAD_WIDTH + sw * 2);

    ctx.fillStyle = theme.roadColor;
    for (const vx of V_ROADS) ctx.fillRect(vx - hw, 180, ROAD_WIDTH, 3220);
    for (const hy of H_ROADS) ctx.fillRect(180, hy - hw, 3480, ROAD_WIDTH);

    ctx.strokeStyle = '#F5B041';
    ctx.lineWidth = 3;
    for (const vx of V_ROADS) {
      for (let i = 0; i < H_ROADS.length; i++) {
        const hy = H_ROADS[i];
        const prev = i === 0 ? 180 : H_ROADS[i - 1] + hw + 18;
        ctx.beginPath();
        ctx.moveTo(vx - 3.5, prev);
        ctx.lineTo(vx - 3.5, hy - hw - 18);
        ctx.moveTo(vx + 3.5, prev);
        ctx.lineTo(vx + 3.5, hy - hw - 18);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(vx - 3.5, H_ROADS[H_ROADS.length - 1] + hw + 18);
      ctx.lineTo(vx - 3.5, 3380);
      ctx.moveTo(vx + 3.5, H_ROADS[H_ROADS.length - 1] + hw + 18);
      ctx.lineTo(vx + 3.5, 3380);
      ctx.stroke();
    }

    for (const hy of H_ROADS) {
      for (let i = 0; i < V_ROADS.length; i++) {
        const vx = V_ROADS[i];
        const prev = i === 0 ? 180 : V_ROADS[i - 1] + hw + 18;
        ctx.beginPath();
        ctx.moveTo(prev, hy - 3.5);
        ctx.lineTo(vx - hw - 18, hy - 3.5);
        ctx.moveTo(prev, hy + 3.5);
        ctx.lineTo(vx - hw - 18, hy + 3.5);
        ctx.stroke();
      }
    }

    if (q !== 'low') {
      ctx.fillStyle = 'rgba(248, 245, 240, 0.8)';
      for (const vx of V_ROADS) {
        for (const hy of H_ROADS) {
          for (let s = -hw + 14; s < hw - 12; s += 18) {
            ctx.fillRect(vx + s, hy - hw - 12, 9, 12);
            ctx.fillRect(vx + s, hy + hw, 9, 12);
            ctx.fillRect(vx - hw - 12, hy + s, 12, 9);
            ctx.fillRect(vx + hw, hy + s, 12, 9);
          }
        }
      }
    }
  }

  private drawParkAndProps(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    q: GraphicsQuality,
    theme: typeof CITY_THEMES['vice'],
  ): void {
    ctx.fillStyle = theme.parkColor;
    ctx.fillRect(1180, 1180, 460, 460);
    ctx.fillStyle = '#E5DDD3';
    ctx.fillRect(1386, 1180, 48, 460);
    ctx.fillRect(1180, 1386, 460, 48);

    for (const prop of BEACH_PROPS) {
      if (prop.x < minX || prop.x > maxX || prop.y < minY || prop.y > maxY) continue;
      if (q === 'low' && (prop.kind === 'bush' || prop.kind === 'chair' || prop.kind === 'cone' || prop.kind === 'bench')) continue;

      if (prop.kind === 'fountain') {
        ctx.fillStyle = '#E8DFD3';
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2AC4C9';
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F6EFE6';
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'court') {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.strokeRect(prop.x - 45, prop.y - 80, 90, 160);
        ctx.beginPath();
        ctx.moveTo(prop.x - 45, prop.y);
        ctx.lineTo(prop.x + 45, prop.y);
        ctx.stroke();
      } else if (prop.kind === 'towel') {
        ctx.save();
        ctx.translate(prop.x, prop.y);
        ctx.rotate(prop.angle);
        ctx.fillStyle = prop.color;
        ctx.fillRect(-10, -16, 20, 32);
        ctx.restore();
      } else if (prop.kind === 'chair') {
        ctx.save();
        ctx.translate(prop.x, prop.y);
        ctx.rotate(prop.angle);
        ctx.fillStyle = prop.color;
        ctx.fillRect(-6, -12, 12, 24);
        ctx.restore();
      } else if (prop.kind === 'bench') {
        ctx.save();
        ctx.translate(prop.x, prop.y);
        ctx.rotate(prop.angle);
        ctx.fillStyle = prop.color;
        ctx.fillRect(-18, -6, 36, 12);
        ctx.restore();
      } else if (prop.kind === 'bush') {
        ctx.fillStyle = prop.color;
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 15, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'cone') {
        ctx.fillStyle = prop.color;
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'umbrella') {
        if (q !== 'low') {
          ctx.fillStyle = 'rgba(20, 16, 28, 0.24)';
          ctx.beginPath();
          ctx.arc(prop.x + 12, prop.y + 8, 22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.save();
        ctx.translate(prop.x, prop.y);
        ctx.rotate(prop.angle);
        ctx.fillStyle = prop.color;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (prop.kind === 'lamp') {
        ctx.fillStyle = '#27272A';
        ctx.beginPath();
        ctx.arc(prop.x, prop.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawStoreDoors(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.65 + Math.sin(this.worldTime * 4.5) * 0.25;
    for (const st of this.stores) {
      const isFood = st.kind === 'food';
      ctx.save();
      ctx.strokeStyle = st.robbed && !isFood ? 'rgba(148,163,184,0.55)' : st.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(st.doorX, st.doorY, (isFood ? 30 : 26) * (0.9 + pulse * 0.14), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = st.robbed && !isFood ? 'rgba(148,163,184,0.18)' : `${st.accentColor}40`;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isFood ? 'FOOD' : st.robbed ? 'EMPTY' : 'STORE', st.doorX, st.doorY + 3);
      ctx.restore();
    }
    // Hospital entrance mat + red cross marker
    ctx.save();
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(HOSPITAL_DOOR_POS.x, HOSPITAL_DOOR_POS.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(239,68,68,0.22)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ER', HOSPITAL_DOOR_POS.x, HOSPITAL_DOOR_POS.y + 4);
    ctx.restore();
  }

  private drawTrafficLights(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number): void {
    const hw = ROAD_WIDTH / 2 + 8;
    for (const tl of this.trafficLights) {
      if (tl.x < minX || tl.x > maxX || tl.y < minY || tl.y > maxY) continue;
      const colorNS = tl.stateNS === 'green' ? '#22C55E' : tl.stateNS === 'yellow' ? '#FACC15' : '#EF4444';
      const colorEW = tl.stateEW === 'green' ? '#22C55E' : tl.stateEW === 'yellow' ? '#FACC15' : '#EF4444';

      // Pole boxes at intersection corners
      const poles = [
        { x: tl.x - hw, y: tl.y - hw, c: colorNS },
        { x: tl.x + hw, y: tl.y + hw, c: colorNS },
        { x: tl.x + hw, y: tl.y - hw, c: colorEW },
        { x: tl.x - hw, y: tl.y + hw, c: colorEW },
      ];
      for (const p of poles) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /**
   * High-detail human-crafted top-down character renderer shared across Player, NPCs, Police, Medics, Friends & Multiplayer Peers.
   */
  private drawCharacterDetailed(
    ctx: CanvasRenderingContext2D,
    opts: {
      jacket: string;
      shirt: string;
      skin: string;
      hair: string;
      walkCycle: number;
      moving: boolean;
      shadow: boolean;
      hairStyle: 'fade' | 'cap' | 'police' | 'medic' | 'long' | 'bun' | 'sunglasses' | 'visor';
      weapon?: WeaponId;
      punchExt?: number;
      hitFlash?: boolean;
      inWater?: boolean;
      scale?: number;
      flat?: boolean;
    },
  ): void {
    const scale = opts.scale ?? 1;
    ctx.scale(scale, opts.flat ? 0.62 : scale);

    if (opts.shadow && !opts.inWater) {
      ctx.fillStyle = 'rgba(12, 10, 18, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-2, 4, 12.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const stride = opts.moving ? Math.sin(opts.walkCycle) * 5.8 : 0;
    if (opts.inWater) {
      // Freestyle swimming arms & gentle water splash foam
      const s = Math.sin(opts.walkCycle) * 9.5;
      ctx.fillStyle = opts.skin;
      ctx.beginPath();
      ctx.ellipse(6 + s, -10.5, 5.2, 3.2, 0.25, 0, Math.PI * 2);
      ctx.ellipse(6 - s, 10.5, 5.2, 3.2, -0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Animated dark pants & crisp sneakers
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(stride - 5.5, -8.5, 9, 5.6, 2.5);
      ctx.roundRect(-stride - 5.5, 2.9, 9, 5.6, 2.5);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(stride + 1.5, -8, 2.5, 4.5);
      ctx.fillRect(-stride + 1.5, 3.4, 2.5, 4.5);
    }

    // Swinging sleeves / arms + skin hands
    const punchExt = opts.punchExt || 0;
    if (!opts.inWater) {
      ctx.fillStyle = opts.hitFlash ? '#FF5A4E' : opts.jacket;
      ctx.beginPath();
      ctx.roundRect(-2 + stride * 0.45, -13.2, 10.5, 5.2, 2.5);
      ctx.roundRect(-2 - stride * 0.45 + punchExt * 0.65, 8.0, 10.5, 5.2, 2.5);
      ctx.fill();
      ctx.fillStyle = opts.skin;
      ctx.beginPath();
      ctx.arc(8.5 + stride * 0.45, -10.6, 3.1, 0, Math.PI * 2);
      ctx.arc(8.5 - stride * 0.45 + punchExt, 10.6 - punchExt * 0.18, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Broad sculpted torso with jacket outline + inner tee collar
    ctx.fillStyle = opts.hitFlash ? '#FF5A4E' : opts.jacket;
    ctx.beginPath();
    ctx.roundRect(-7.8, -11.4, 15.2, 22.8, 6.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Inner shirt V / collar stripe / police badge or medic red cross
    ctx.fillStyle = opts.shirt;
    ctx.beginPath();
    ctx.roundRect(0.5, -4.6, 6.8, 9.2, 2.4);
    ctx.fill();

    if (opts.hairStyle === 'police') {
      // Tactical vest straps & shiny badge
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-2, -9.5, 6, 19);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(3.5, 5.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(1, -7.2, 3, 2);
    } else if (opts.hairStyle === 'medic') {
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-3.5, -5.5, 3.6, 11);
      ctx.fillRect(-7.2, -1.8, 11, 3.6);
    }

    // Weapon barrel & receiver when armed
    if (opts.weapon && opts.weapon !== 'fists' && !opts.inWater) {
      const len = opts.weapon === 'rifle' ? 16 : opts.weapon === 'shotgun' ? 14 : opts.weapon === 'smg' ? 10 : 8.5;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(8, -9.8, len, 3.8);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(9.5, -9.0, len - 3, 1.4);
    }

    // Subtle ear notches + sculpted head
    ctx.fillStyle = opts.skin;
    ctx.beginPath();
    ctx.arc(0.5, -7.4, 1.8, 0, Math.PI * 2);
    ctx.arc(0.5, 7.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0.8, 0, 7.4, 0, Math.PI * 2);
    ctx.fill();

    // Distinct hairstyles, caps, sunglasses & hats
    if (opts.hairStyle === 'police') {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(-0.5, 0, 7.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(3.2, -6.2, 6.2, 12.4, 3);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(2.2, -1.6, 2.8, 3.2);
    } else if (opts.hairStyle === 'medic') {
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, Math.PI * 0.42, Math.PI * 1.58);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(2.5, -2.5, 3, 5);
      ctx.fillRect(1.5, -1.5, 5, 3);
    } else if (opts.hairStyle === 'cap') {
      ctx.fillStyle = opts.hair;
      ctx.beginPath();
      ctx.arc(0, 0, 7.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(3, -5.6, 6.2, 11.2, 3);
      ctx.fill();
    } else if (opts.hairStyle === 'long') {
      ctx.fillStyle = opts.hair;
      ctx.beginPath();
      ctx.arc(-1.8, 0, 7.6, Math.PI * 0.42, Math.PI * 1.58);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-7, 0, 4.5, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (opts.hairStyle === 'bun') {
      ctx.fillStyle = opts.hair;
      ctx.beginPath();
      ctx.arc(-1.4, 0, 7.1, Math.PI * 0.48, Math.PI * 1.52);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-7.6, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = opts.hair;
      ctx.beginPath();
      ctx.arc(-1.4, 0, 7.3, Math.PI * 0.48, Math.PI * 1.52);
      ctx.fill();
    }

    // Crisp dark shades / glasses on stylish characters
    if (opts.hairStyle === 'sunglasses' || opts.hairStyle === 'visor') {
      ctx.fillStyle = '#09090B';
      ctx.fillRect(4.8, -5.2, 2.4, 4.2);
      ctx.fillRect(4.8, 1.0, 2.4, 4.2);
    }
  }

  private drawEmsMedicAndStretcher(ctx: CanvasRenderingContext2D): void {
    if (this.emsState !== 'medic_stretcher' && this.emsState !== 'loading') return;
    // Detailed wheeled EMS stretcher
    ctx.save();
    ctx.translate(this.emsStretcherPos.x, this.emsStretcherPos.y);
    ctx.rotate(this.emsMedicAngle);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(-14, -5, 29, 15);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.roundRect(-15, -8, 30, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-10, -5.5, 20, 11);
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.roundRect(-13.5, -4.5, 6.5, 9, 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(this.emsMedicPos.x, this.emsMedicPos.y);
    ctx.rotate(this.emsMedicAngle);
    this.drawCharacterDetailed(ctx, {
      jacket: '#FFFFFF',
      shirt: '#EF4444',
      skin: '#E3A97C',
      hair: '#1C1917',
      walkCycle: this.worldTime * 11,
      moving: true,
      shadow: true,
      hairStyle: 'medic',
    });
    ctx.restore();
  }

  private drawFriendCompanion(ctx: CanvasRenderingContext2D): void {
    const f = this.friendCompanion;
    if (!f) return;
    const spec = CHARACTER_SPECS.find((c) => c.id === f.characterId) || CHARACTER_SPECS[1];
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.angle);
    this.drawCharacterDetailed(ctx, {
      jacket: spec.jacketColor,
      shirt: spec.shirtColor,
      skin: spec.skinColor,
      hair: spec.hairColor,
      walkCycle: f.walkCycle,
      moving: dist(f.x, f.y, this.player.x, this.player.y) > 62,
      shadow: true,
      hairStyle: f.characterId === 'nova' ? 'long' : f.characterId === 'rook' ? 'cap' : 'sunglasses',
    });
    ctx.restore();

    ctx.save();
    ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(`★ ${f.name}`, f.x, f.y - 20);
    ctx.fillStyle = '#4ADE80';
    ctx.fillText(`★ ${f.name}`, f.x, f.y - 20);
    ctx.restore();
  }

  private drawRemotePlayers(ctx: CanvasRenderingContext2D): void {
    for (const rp of this.remotePlayers) {
      const spec = CHARACTER_SPECS.find((c) => c.id === rp.characterId) || CHARACTER_SPECS[0];
      ctx.save();
      ctx.translate(rp.x, rp.y);
      if (rp.vehicleKind) {
        const vs = VEHICLE_SPECS[rp.vehicleKind] || VEHICLE_SPECS.coupe;
        ctx.rotate(rp.angle);
        ctx.fillStyle = rp.vehicleColor || '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(-vs.length / 2, -vs.width / 2, vs.length, vs.width, 6);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.rotate(rp.angle);
        this.drawCharacterDetailed(ctx, {
          jacket: spec.jacketColor,
          shirt: spec.shirtColor,
          skin: spec.skinColor,
          hair: spec.hairColor,
          walkCycle: this.worldTime * 8,
          moving: !rp.downed,
          shadow: true,
          hairStyle: rp.characterId === 'nova' ? 'long' : rp.characterId === 'rook' ? 'cap' : 'sunglasses',
          flat: rp.downed,
          inWater: rp.inWater,
        });
      }
      ctx.restore();

      ctx.save();
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(rp.name, rp.x, rp.y - 25);
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(rp.name, rp.x, rp.y - 25);
      ctx.restore();
    }
  }

  private drawTireMarks(ctx: CanvasRenderingContext2D): void {
    ctx.lineCap = 'round';
    for (const tm of this.tireMarks) {
      ctx.strokeStyle = tm.color;
      ctx.lineWidth = tm.width;
      ctx.beginPath();
      ctx.moveTo(tm.x1, tm.y1);
      ctx.lineTo(tm.x2, tm.y2);
      ctx.stroke();
    }
  }

  private drawJumpRamps(ctx: CanvasRenderingContext2D): void {
    for (const r of JUMP_RAMPS) {
      ctx.save();
      const grad = ctx.createLinearGradient(r.x, r.y, r.x + r.w * r.dirX, r.y + r.h * r.dirY);
      grad.addColorStop(0, '#334155');
      grad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = grad;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 3;
      ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.restore();
    }
  }

  private drawGarageZone(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.55 + Math.sin(this.worldTime * 4) * 0.25;
    ctx.save();
    ctx.strokeStyle = `rgba(245, 158, 11, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(RESPAWN_GARAGE_POS.x - 58, RESPAWN_GARAGE_POS.y - 34, 116, 68);
    ctx.setLineDash([]);
    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RESPRAY', RESPAWN_GARAGE_POS.x, RESPAWN_GARAGE_POS.y + 5);
    ctx.restore();
  }

  private drawMissionMarkers(ctx: CanvasRenderingContext2D): void {
    if (!this.mission) return;
    const t = this.mission.target;
    const pulse = 1 + Math.sin(this.worldTime * 5) * 0.12;
    const markerColor = this.mission.kind === 'checkpoint_dash' ? '#4CD6C8' : '#F7B93E';
    ctx.save();
    ctx.strokeStyle = markerColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 46 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawPickups(ctx: CanvasRenderingContext2D): void {
    for (const pk of this.pickups) {
      if (pk.collected) continue;
      const bob = Math.sin(pk.bobPhase) * 3;
      const color = pk.kind === 'cash' ? '#22C55E' : pk.kind === 'armor' ? '#38BDF8' : pk.kind === 'health' ? '#FB7185' : '#F7B93E';
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.kind === 'cash' ? '$' : pk.kind === 'armor' ? 'A' : pk.kind === 'briefcase' ? 'B' : '+', 0, 1);
      ctx.restore();
    }
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, q: GraphicsQuality): void {
    const p = this.player;
    const charSpec = CHARACTER_SPECS.find((c) => c.id === this.save.characterId) || CHARACTER_SPECS[0];
    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.arrestProgress > 0) {
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 28, -Math.PI / 2, -Math.PI / 2 + p.arrestProgress * Math.PI * 2);
      ctx.stroke();
    }

    if (p.inWater) {
      const r = 12 + ((this.worldTime * 18) % 16);
      ctx.strokeStyle = `rgba(255,255,255,${0.75 - r / 30})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    const flat = p.tackledTimer > 0 || p.downed;
    const scale = (1 + p.jumpZ * 0.012) * (p.crouching ? 0.88 : 1) * (flat ? 1.15 : 1);
    const punchExt = p.punchAnim > 0 ? Math.sin(p.punchAnim * Math.PI) * 14 : 0;
    ctx.rotate(p.angle);
    this.drawCharacterDetailed(ctx, {
      jacket: charSpec.jacketColor,
      shirt: charSpec.shirtColor,
      skin: charSpec.skinColor,
      hair: charSpec.hairColor,
      walkCycle: p.inWater ? p.swimCycle : p.walkCycle,
      moving: Math.hypot(p.vx, p.vy) > 12 || p.inWater,
      shadow: q !== 'low',
      hairStyle: charSpec.id === 'nova' ? 'long' : charSpec.id === 'rook' ? 'cap' : 'sunglasses',
      weapon: p.weapon,
      punchExt,
      hitFlash: p.hitFlash > 0.2,
      inWater: p.inWater,
      scale,
      flat,
    });

    if (p.punchAnim > 0.25) {
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.9)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(11, 2, 16, -0.75, 0.75);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPeds(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number, q: GraphicsQuality): void {
    for (const p of this.peds) {
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.state === 'dead') {
        ctx.globalAlpha = Math.min(1, p.deathTimer);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.shirtColor;
        ctx.beginPath();
        ctx.roundRect(-12, -6.5, 24, 13, 4);
        ctx.fill();
        ctx.fillStyle = p.skinColor;
        ctx.beginPath();
        ctx.arc(9, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      if (p.role === 'swimmer') {
        const ripple = 11 + ((this.worldTime * 15 + (p.swimPhase || 0) * 8) % 15);
        ctx.strokeStyle = `rgba(255,255,255,${0.72 - ripple / 30})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ripple, 0, Math.PI * 2);
        ctx.stroke();

        ctx.rotate(p.angle);
        this.drawCharacterDetailed(ctx, {
          jacket: p.shirtColor,
          shirt: p.skinColor,
          skin: p.skinColor,
          hair: p.hairColor,
          walkCycle: p.walkCycle,
          moving: true,
          shadow: false,
          hairStyle: 'sunglasses',
          inWater: true,
          scale: 0.94,
        });
        ctx.restore();
        continue;
      }

      const idHash = p.id.charCodeAt(p.id.length - 1) % 5;
      const hairStyle =
        p.role === 'police'
          ? 'police'
          : p.role === 'medic'
            ? 'medic'
            : p.role === 'rival'
              ? 'sunglasses'
              : idHash === 0
                ? 'cap'
                : idHash === 1
                  ? 'long'
                  : idHash === 2
                    ? 'bun'
                    : idHash === 3
                      ? 'sunglasses'
                      : 'fade';

      ctx.rotate(p.angle);
      this.drawCharacterDetailed(ctx, {
        jacket: p.role === 'police' ? '#1E3A8A' : p.shirtColor,
        shirt: p.role === 'police' ? '#0F172A' : p.role === 'rival' ? '#18181B' : '#F8FAFC',
        skin: p.skinColor,
        hair: p.hairColor,
        walkCycle: p.walkCycle,
        moving: p.state !== 'stunned' && p.role !== 'beachgoer',
        shadow: q !== 'low',
        hairStyle,
        weapon: p.role === 'rival' ? 'pistol' : p.role === 'police' && this.wanted >= 3 ? 'pistol' : 'fists',
        hitFlash: p.hitFlash > 0.2,
      });
      ctx.restore();
    }
  }

  private drawVehicles(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    airbornePass: boolean,
    q: GraphicsQuality,
  ): void {
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      if ((v.airZ > 2) !== airbornePass) continue;
      if (v.x < minX || v.x > maxX || v.y < minY || v.y > maxY) continue;

      const spec = VEHICLE_SPECS[v.kind];
      const hl = spec.length / 2;
      const hw = spec.width / 2;
      const scale = 1 + v.airZ * 0.008;

      ctx.save();
      ctx.translate(v.x, v.y);

      if (q !== 'low') {
        ctx.save();
        ctx.translate(6 + v.airZ * 0.35, 8 + v.airZ * 0.35);
        ctx.rotate(v.angle);
        ctx.fillStyle = 'rgba(12, 10, 18, 0.38)';
        ctx.beginPath();
        ctx.roundRect(-hl, -hw, spec.length, spec.width, spec.isBoat ? 12 : 7);
        ctx.fill();
        ctx.restore();
      }

      ctx.scale(scale, scale);
      ctx.rotate(v.angle);

      if (spec.isBoat) {
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.moveTo(hl + 6, 0);
        ctx.quadraticCurveTo(hl * 0.4, -hw, -hl, -hw + 3);
        ctx.lineTo(-hl, hw - 3);
        ctx.quadraticCurveTo(hl * 0.4, hw, hl + 6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FF5A4E';
        ctx.fillRect(-hl + 6, -3, spec.length - 12, 6);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(6, 0, hw - 5, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }

      // Open driver door swing
      if (v.doorOpen > 0.05) {
        ctx.save();
        ctx.translate(4, -hw);
        ctx.rotate(-v.doorOpen * 0.95);
        ctx.fillStyle = v.color;
        ctx.fillRect(-16, -2, 16, 4);
        ctx.restore();
      }

      // Soft-body deformed car hull polygon!
      const dFL = v.dentFL * 9;
      const dFR = v.dentFR * 9;
      const dRL = v.dentRL * 9;
      const dRR = v.dentRR * 9;
      ctx.fillStyle = v.damageFlash > 0.25 ? '#FFFFFF' : v.color;
      ctx.beginPath();
      ctx.moveTo(-hl + dRL, -hw + dRL * 0.6);
      ctx.lineTo(hl - dFL, -hw + dFL * 0.6);
      ctx.lineTo(hl - dFR, hw - dFR * 0.6);
      ctx.lineTo(-hl + dRR, hw - dRR * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Crumple scratch lines
      if (dFL + dFR + dRL + dRR > 1.5) {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        if (dFL > 0.5) {
          ctx.beginPath();
          ctx.moveTo(hl - 10, -hw + 2);
          ctx.lineTo(hl - 2, -hw + 9);
          ctx.stroke();
        }
        if (dFR > 0.5) {
          ctx.beginPath();
          ctx.moveTo(hl - 10, hw - 2);
          ctx.lineTo(hl - 2, hw - 9);
          ctx.stroke();
        }
      }

      // Special Ambulance red cross markings & lightbar!
      if (v.kind === 'ambulance') {
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-16, -hw + 4, 24, spec.width - 8);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-6, -9, 4, 18);
        ctx.fillRect(-13, -2, 18, 4);
        const flash = Math.sin(v.sirenPhase) > 0;
        ctx.fillStyle = flash ? '#EF4444' : '#FFFFFF';
        ctx.fillRect(8, -10, 5, 8);
        ctx.fillStyle = !flash ? '#EF4444' : '#FFFFFF';
        ctx.fillRect(8, 2, 5, 8);
      } else if (v.kind === 'police') {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(-10, -hw + 2, 22, spec.width - 4);
        const flashRed = Math.sin(v.sirenPhase) > 0;
        ctx.fillStyle = flashRed ? '#EF4444' : '#7F1D1D';
        ctx.fillRect(-4, -9, 6, 9);
        ctx.fillStyle = !flashRed ? '#3B82F6' : '#1E3A8A';
        ctx.fillRect(-4, 0, 6, 9);
      } else if (v.kind === 'taxi') {
        ctx.fillStyle = '#18181B';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(-3, -3, 6, 6);
      }

      ctx.fillStyle = v.windowBroken ? '#64748B' : '#141B24';
      ctx.fillRect(hl * 0.14, -hw + 4, 11, spec.width - 8);

      ctx.fillStyle = '#FFF7D6';
      ctx.fillRect(hl - 3, -hw + 4, 3, 6);
      ctx.fillRect(hl - 3, hw - 10, 3, 6);
      // Glowing bright brake lights when stopped or braking!
      const braking = v.driver !== 'none' && (Math.abs(v.speed) < 18 || (v.driver === 'player' && (this.input.down || this.input.touchBrake)));
      ctx.fillStyle = braking ? '#FF2A2A' : '#B91C1C';
      ctx.fillRect(-hl, -hw + 4, braking ? 4 : 2.5, 6);
      ctx.fillRect(-hl, hw - 10, braking ? 4 : 2.5, 6);

      ctx.restore();
    }
  }

  private drawBuildings(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    q: GraphicsQuality,
    theme: typeof CITY_THEMES['vice'],
    darkness: number,
  ): void {
    const nightGlow = clamp((darkness - 0.14) / 0.36, 0, 1);
    for (const b of BUILDINGS) {
      if (b.x + b.w < minX - 120 || b.x > maxX + 120 || b.y + b.h < minY - 120 || b.y > maxY + 120) continue;

      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const factor = q === 'low' ? 0 : b.height * (q === 'ultra' ? 0.0017 : 0.0011);
      const offX = clamp((cx - this.camX) * factor, -32, 32);
      const offY = clamp((cy - this.camY) * factor, -32, 32);

      if (q !== 'low') {
        ctx.fillStyle = 'rgba(18, 12, 24, 0.32)';
        ctx.fillRect(b.x - 22, b.y + 18, b.w + 18, b.h + 10);
      }

      ctx.fillStyle = b.baseColor;
      ctx.fillRect(b.x, b.y, b.w, b.h);

      if (q !== 'low') {
        this.drawBuildingFace(ctx, b, offX, offY, nightGlow, theme.windowColor);
      }

      const rx = b.x + offX;
      const ry = b.y + offY;
      ctx.fillStyle = b.roofColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, b.w, b.h, b.style === 'artdeco' && q !== 'low' ? 8 : 3);
      ctx.fill();

      ctx.strokeStyle = b.accentColor;
      ctx.lineWidth = b.style === 'artdeco' ? 4 : 2.5;
      ctx.stroke();

      // Tall office rooftop illuminated skylight / glowing windows at night!
      if (b.tallOffice && nightGlow > 0.08) {
        ctx.save();
        ctx.globalAlpha = nightGlow * 0.92;
        ctx.fillStyle = theme.windowColor;
        const cols = Math.floor((b.w - 36) / 22);
        const rows = Math.floor((b.h - 36) / 22);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (((r * 7 + c * 13 + b.x) % 5) === 0) continue; // realistic varied office lights
            ctx.fillRect(rx + 20 + c * 22, ry + 20 + r * 22, 12, 10);
          }
        }
        ctx.restore();
      }

      if (b.hasPool && q !== 'low') {
        ctx.fillStyle = '#25B8C4';
        ctx.fillRect(rx + 22, ry + 26, Math.min(68, b.w - 44), 34);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.strokeRect(rx + 22, ry + 26, Math.min(68, b.w - 44), 34);
      }

      if (b.hasHelipad) {
        const hx = rx + b.w / 2;
        const hy = ry + b.h / 2;
        ctx.strokeStyle = '#F7B93E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#F7B93E';
        ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', hx, hy + 1);
      }

      if (b.isHospital) {
        const cxH = rx + b.w * 0.25;
        const cyH = ry + b.h * 0.5;
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(cxH - 18, cyH - 6, 36, 12);
        ctx.fillRect(cxH - 6, cyH - 18, 12, 36);
      }

      if (b.label) {
        ctx.fillStyle = b.accentColor;
        ctx.font = `900 ${Math.min(20, b.w * 0.14)}px "Big Shoulders Display", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.label, rx + b.w / 2, ry + b.h * 0.62);
      }
    }
  }

  private drawBuildingFace(
    ctx: CanvasRenderingContext2D,
    b: Building,
    offX: number,
    offY: number,
    nightGlow: number,
    winColor: string,
  ): void {
    const x1 = b.x;
    const y1 = b.y;
    const x2 = b.x + b.w;
    const y2 = b.y + b.h;
    const rx1 = x1 + offX;
    const ry1 = y1 + offY;
    const rx2 = x2 + offX;
    const ry2 = y2 + offY;

    const paintQuad = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number, p4x: number, p4y: number, shade: string) => {
      ctx.fillStyle = b.baseColor;
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(p3x, p3y);
      ctx.lineTo(p4x, p4y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade;
      ctx.fill();

      // Side-wall office window stripes lit up at night!
      if (b.tallOffice && nightGlow > 0.1) {
        ctx.save();
        ctx.strokeStyle = winColor;
        ctx.globalAlpha = nightGlow * 0.72;
        ctx.lineWidth = 2;
        for (let t = 0.25; t <= 0.75; t += 0.25) {
          ctx.beginPath();
          ctx.moveTo(p1x + (p4x - p1x) * t, p1y + (p4y - p1y) * t);
          ctx.lineTo(p2x + (p3x - p2x) * t, p2y + (p3y - p2y) * t);
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    if (offY < 0) paintQuad(x1, y2, x2, y2, rx2, ry2, rx1, ry2, 'rgba(0,0,0,0.18)');
    if (offY > 0) paintQuad(x1, y1, x2, y1, rx2, ry1, rx1, ry1, 'rgba(255,220,180,0.08)');
    if (offX > 0) paintQuad(x1, y1, x1, y2, rx1, ry2, rx1, ry1, 'rgba(0,0,0,0.26)');
    if (offX < 0) paintQuad(x2, y1, x2, y2, rx2, ry2, rx2, ry1, 'rgba(255,210,165,0.12)');
  }

  private drawPalms(ctx: CanvasRenderingContext2D, minX: number, maxX: number, minY: number, maxY: number, q: GraphicsQuality): void {
    for (const palm of PALM_TREES) {
      if (palm.x < minX - 60 || palm.x > maxX + 60 || palm.y < minY - 60 || palm.y > maxY + 60) continue;
      const sway = q === 'low' ? 0 : Math.sin(this.worldTime * 1.45 + palm.phase) * 0.08;
      ctx.save();
      ctx.translate(palm.x, palm.y);
      ctx.rotate(sway);
      const frondCount = q === 'low' ? 5 : palm.fronds;
      for (let f = 0; f < frondCount; f++) {
        const a = (f / frondCount) * Math.PI * 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = f % 2 === 0 ? '#2E7D4A' : '#3C9E59';
        ctx.beginPath();
        ctx.ellipse(palm.size * 0.55, 0, palm.size * 0.58, palm.size * 0.17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#5B3A29';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawDynamicLights(
    ctx: CanvasRenderingContext2D,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    darkness: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const v of this.vehicles) {
      if (v.destroyed || v.driver === 'none' || v.x < minX - 100 || v.x > maxX + 100 || v.y < minY - 100 || v.y > maxY + 100) continue;
      const spec = VEHICLE_SPECS[v.kind];
      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.angle);
      const grad = ctx.createRadialGradient(spec.length * 0.5, 0, 6, spec.length * 2.2, 0, 128);
      grad.addColorStop(0, `rgba(255, 238, 178, ${0.46 * darkness + 0.1})`);
      grad.addColorStop(1, 'rgba(255, 238, 178, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(spec.length * 0.42, -12);
      ctx.lineTo(spec.length * 3.0, -62);
      ctx.lineTo(spec.length * 3.0, 62);
      ctx.lineTo(spec.length * 0.42, 12);
      ctx.closePath();
      ctx.fill();

      // Flashing police / ambulance ground light reflections at night!
      if (v.kind === 'police' || v.kind === 'ambulance') {
        const flash = Math.sin(v.sirenPhase) > 0;
        const sirenCol = v.kind === 'ambulance' ? 'rgba(239, 68, 68,' : flash ? 'rgba(239, 68, 68,' : 'rgba(59, 130, 246,';
        const sg = ctx.createRadialGradient(0, 0, 8, 0, 0, 95);
        sg.addColorStop(0, `${sirenCol} ${0.42 * darkness + 0.08})`);
        sg.addColorStop(1, `${sirenCol} 0)`);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, 95, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const prop of BEACH_PROPS) {
      if (prop.kind !== 'lamp' || prop.x < minX || prop.x > maxX || prop.y < minY || prop.y > maxY) continue;
      const g = ctx.createRadialGradient(prop.x, prop.y, 4, prop.x, prop.y, 88);
      g.addColorStop(0, `rgba(255, 210, 140, ${0.46 * darkness})`);
      g.addColorStop(1, 'rgba(255, 200, 130, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y, 88, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const b of this.projectiles) {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
      ctx.stroke();
    }
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    for (const pt of this.particles) {
      const t = 1 - pt.life / pt.maxLife;
      const sz = pt.size + (pt.endSize - pt.size) * t;
      ctx.save();
      ctx.globalAlpha = pt.alpha * (1 - t);
      ctx.fillStyle = pt.color;
      if (pt.kind === 'glass') ctx.fillRect(pt.x - sz / 2, pt.y - sz / 2, sz, sz);
      else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.5, sz), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawSpeechBubbles(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const sb of this.speechBubbles) {
      const alpha = clamp(sb.life / 0.6, 0, 1);
      ctx.globalAlpha = alpha;
      const tw = ctx.measureText(sb.text).width;
      const bw = tw + 16;
      const bh = 22;
      ctx.fillStyle = 'rgba(15, 18, 28, 0.88)';
      ctx.beginPath();
      ctx.roundRect(sb.x - bw / 2, sb.y - bh, bw, bh, 8);
      ctx.fill();
      ctx.strokeStyle = sb.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = sb.color;
      ctx.fillText(sb.text, sb.x, sb.y - 7);
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = `900 ${Math.round(18 * ft.scale)}px "Big Shoulders Display", sans-serif`;
      ctx.fillStyle = '#0F172A';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private drawAtmosphereOverlay(ctx: CanvasRenderingContext2D, theme: typeof CITY_THEMES['vice'], darkness: number): void {
    if (this.timeOfDay > 0.5 && this.timeOfDay < 0.72) {
      const g = ctx.createLinearGradient(0, 0, this.viewW, this.viewH);
      g.addColorStop(0, theme.skySunsetTint);
      g.addColorStop(1, 'rgba(28, 22, 54, 0.25)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    } else if (darkness > 0.22) {
      ctx.fillStyle = `rgba(10, 14, 34, ${Math.min(0.55, darkness * 0.92)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private renderMinimap(): void {
    if (!this.minimapCanvas) return;
    const mctx = this.minimapCanvas.getContext('2d');
    if (!mctx) return;
    const size = this.minimapCanvas.width;
    const scale = 0.088;

    mctx.clearRect(0, 0, size, size);
    mctx.save();
    mctx.beginPath();
    mctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    mctx.clip();

    mctx.fillStyle = '#181E24';
    mctx.fillRect(0, 0, size, size);
    mctx.translate(size / 2, size / 2);
    mctx.scale(scale, scale);
    mctx.translate(-this.player.x, -this.player.y);

    const theme = CITY_THEMES[this.save.cityId];
    mctx.fillStyle = theme.shoreColor;
    mctx.fillRect(BEACH_START_X, 0, 320, WORLD_HEIGHT);
    mctx.fillStyle = theme.waterMid;
    mctx.fillRect(SHORE_X, 0, WORLD_WIDTH - SHORE_X, WORLD_HEIGHT);
    mctx.fillStyle = '#9D6E48';
    mctx.fillRect(PIER_RECT.x, PIER_RECT.y, PIER_RECT.w, PIER_RECT.h);

    mctx.fillStyle = '#4B5563';
    for (const vx of V_ROADS) mctx.fillRect(vx - 60, 180, 120, 3220);
    for (const hy of H_ROADS) mctx.fillRect(180, hy - 60, 3480, 120);

    mctx.fillStyle = '#2B333E';
    for (const b of BUILDINGS) mctx.fillRect(b.x, b.y, b.w, b.h);

    for (const st of this.stores) {
      mctx.fillStyle = st.kind === 'food' ? '#F97316' : st.robbed ? '#64748B' : '#10B981';
      mctx.beginPath();
      mctx.arc(st.doorX, st.doorY, 44, 0, Math.PI * 2);
      mctx.fill();
    }

    // Hospital red marker on minimap
    mctx.fillStyle = '#EF4444';
    mctx.beginPath();
    mctx.arc(HOSPITAL_DOOR_POS.x, HOSPITAL_DOOR_POS.y, 48, 0, Math.PI * 2);
    mctx.fill();

    // Multiplayer friends dots on minimap
    for (const rp of this.remotePlayers) {
      mctx.fillStyle = '#38BDF8';
      mctx.beginPath();
      mctx.arc(rp.x, rp.y, 42, 0, Math.PI * 2);
      mctx.fill();
    }

    mctx.fillStyle = '#F59E0B';
    mctx.fillRect(RESPAWN_GARAGE_POS.x - 36, RESPAWN_GARAGE_POS.y - 36, 72, 72);

    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      if (v.driver === 'police') {
        mctx.fillStyle = this.wanted > 0 || v.chaseTargetVehicleId ? (Math.sin(this.worldTime * 14) > 0 ? '#EF4444' : '#3B82F6') : '#60A5FA';
        mctx.beginPath();
        mctx.arc(v.x, v.y, 32, 0, Math.PI * 2);
        mctx.fill();
      } else if (v.driver === 'ambulance') {
        mctx.fillStyle = '#FFFFFF';
        mctx.beginPath();
        mctx.arc(v.x, v.y, 36, 0, Math.PI * 2);
        mctx.fill();
      }
    }

    mctx.save();
    mctx.translate(this.player.x, this.player.y);
    mctx.rotate(this.player.angle);
    mctx.fillStyle = '#FFFFFF';
    mctx.beginPath();
    mctx.moveTo(64, 0);
    mctx.lineTo(-42, -40);
    mctx.lineTo(-22, 0);
    mctx.lineTo(-42, 40);
    mctx.closePath();
    mctx.fill();
    mctx.restore();
    mctx.restore();

    mctx.strokeStyle = this.wanted > 0 ? (Math.sin(this.worldTime * 12) > 0 ? '#EF4444' : '#3B82F6') : 'rgba(255,255,255,0.45)';
    mctx.lineWidth = 3;
    mctx.beginPath();
    mctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    mctx.stroke();
  }

  private pushHudSnapshot(): void {
    const playerCar = this.player.vehicleId
      ? this.vehicles.find((v) => v.id === this.player.vehicleId) || null
      : null;
    const nearbyCar = !playerCar && !this.player.insideStoreId ? this.findNearestEnterableVehicle() : null;
    const nearStoreDoor = !playerCar && !this.player.insideStoreId ? this.findNearbyStoreDoor() : null;
    const insideStore = this.player.insideStoreId ? this.stores.find((s) => s.id === this.player.insideStoreId) || null : null;
    const speedMph = playerCar ? Math.round(Math.abs(playerCar.speed) * 0.24) : 0;

    let hijackLabel = '';
    if (this.player.hijack) {
      if (this.player.hijack.phase === 'walking') hijackLabel = 'Opening Door...';
      else if (this.player.hijack.phase === 'breaking') hijackLabel = 'Breaking Window!';
      else if (this.player.hijack.phase === 'pulling') hijackLabel = 'Pulling Driver Out!';
      else hijackLabel = 'Getting In...';
    }

    this.onHudUpdate({
      mode: this.mode,
      playMode: this.save.playMode,
      cityId: this.save.cityId,
      cityName: CITY_THEMES[this.save.cityId].name,
      characterId: this.save.characterId,
      weapon: this.player.weapon,
      graphicsQuality: this.save.graphicsQuality,
      softBodyCrash: this.save.softBodyCrash,
      cash: this.save.cash,
      health: Math.ceil(this.player.health),
      maxHealth: this.player.maxHealth,
      armor: Math.ceil(this.player.armor),
      maxArmor: this.player.maxArmor,
      wanted: this.wanted,
      wantedCooldown: this.wantedEscapeTimer,
      arrestProgress: this.player.arrestProgress,
      crouching: this.player.crouching,
      isTackled: this.player.tackledTimer > 0,
      inWater: this.player.inWater,
      inVehicle: Boolean(playerCar),
      isHijacking: Boolean(this.player.hijack),
      hijackLabel,
      vehicleName: playerCar ? VEHICLE_SPECS[playerCar.kind].name : '',
      vehicleHealth: playerCar ? Math.ceil(playerCar.health) : 0,
      vehicleMaxHealth: playerCar ? playerCar.maxHealth : 100,
      vehicleIsBoat: playerCar ? Boolean(VEHICLE_SPECS[playerCar.kind].isBoat) : false,
      speedMph,
      canEnterVehicle: Boolean(nearbyCar),
      nearbyVehicleName: nearbyCar ? VEHICLE_SPECS[nearbyCar.kind].name : '',
      nearbyVehicleLocked: nearbyCar ? nearbyCar.locked && !nearbyCar.windowBroken : false,
      canRobStore: Boolean(insideStore && !insideStore.robbed && insideStore.robProgress === 0),
      nearStoreName: nearStoreDoor ? nearStoreDoor.name : '',
      nearStoreEnter: Boolean(nearStoreDoor),
      insideStoreName: insideStore ? insideStore.name : null,
      storeRobProgress: insideStore ? insideStore.robProgress : 0,
      storeRobbed: insideStore ? insideStore.robbed : false,
      ambulanceActive: this.emsState !== 'none' || this.vehicles.some((v) => v.driver === 'ambulance' && !v.destroyed),
      emsState: this.emsState,
      hospitalFade: this.hospitalFade,
      nearbyFoodStore: Boolean(insideStore && insideStore.kind === 'food'),
      friendCompanionName: this.friendCompanion ? this.friendCompanion.name : null,
      remotePlayerCount: this.remotePlayers.length,
      roomCode: this.mpRoom,
      connected: this.mpConnected,
      district: this.currentDistrict,
      radioStation: this.save.radioStation,
      timeMode: this.save.timeMode,
      timeLabel: this.getTimeLabel(),
      muted: this.save.muted,
      voicesEnabled: this.save.voicesEnabled,
      orientationMode: this.save.orientationMode,
      controlsMode: this.save.controlsMode,
      loadingProgress: this.loadingProgress,
      loadingTip: this.loadingTip,
      mission: this.mission
        ? {
            title: this.mission.title,
            subtitle: this.mission.subtitle,
            reward: this.mission.reward,
            timeLeft: Math.max(0, Math.ceil(this.mission.timeLeft)),
            progress: `${this.mission.step}/${this.mission.totalSteps}`,
            distance: Math.round(dist(this.player.x, this.player.y, this.mission.target.x, this.mission.target.y) / 4),
          }
        : null,
      toast: this.toast ? { id: this.toast.id, text: this.toast.text, accent: this.toast.accent } : null,
      stuntBanner: this.stuntBanner ? { id: this.stuntBanner.id, text: this.stuntBanner.text, bonus: this.stuntBanner.bonus } : null,
      wastedReason: this.wastedReason,
      stats: {
        missionsCompleted: this.save.missionsCompleted,
        stuntsLanded: this.save.stuntsLanded,
        storesRobbed: this.save.storesRobbed,
        bestCash: this.save.bestCash,
      },
    });
  }

  dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    this.canvas.removeEventListener('pointermove', this.pointerMoveHandler);
    this.canvas.removeEventListener('pointerdown', this.pointerDownHandler);
    window.removeEventListener('pointerup', this.pointerUpHandler);
    this.canvas.removeEventListener('contextmenu', this.contextMenuHandler);
    this.mp?.disconnect();
    this.sound.dispose();
  }
}
