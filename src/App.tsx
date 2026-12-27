import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterModal } from './components/CharacterModal';
import { FoodMenuModal } from './components/FoodMenuModal';
import { GameHUD } from './components/GameHUD';
import { GarageModal } from './components/GarageModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhoneModal } from './components/PhoneModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import { WeaponWheel } from './components/WeaponWheel';
import { GameEngine } from './game/engine';
import { CITY_THEMES } from './game/map';
import { DEFAULT_SAVE } from './game/storage';
import { ChatMessage, HudSnapshot, RemotePlayer, SaveData } from './game/types';

const HERO_IMG = './src/assets/images/sunline_hero_cover_1798372509823.jpg';

const INITIAL_HUD: HudSnapshot = {
  mode: 'TITLE',
  playMode: DEFAULT_SAVE.playMode,
  cityId: DEFAULT_SAVE.cityId,
  cityName: CITY_THEMES[DEFAULT_SAVE.cityId].name,
  characterId: DEFAULT_SAVE.characterId,
  weapon: 'pistol',
  graphicsQuality: DEFAULT_SAVE.graphicsQuality,
  softBodyCrash: DEFAULT_SAVE.softBodyCrash,
  cash: DEFAULT_SAVE.cash,
  health: 100,
  maxHealth: 100,
  armor: 50,
  maxArmor: 50,
  wanted: 0,
  wantedCooldown: 0,
  arrestProgress: 0,
  crouching: false,
  isTackled: false,
  inWater: false,
  inVehicle: false,
  isHijacking: false,
  hijackLabel: '',
  vehicleName: '',
  vehicleHealth: 0,
  vehicleMaxHealth: 100,
  vehicleIsBoat: false,
  speedMph: 0,
  canEnterVehicle: false,
  nearbyVehicleName: '',
  nearbyVehicleLocked: false,
  canRobStore: false,
  nearStoreName: '',
  nearStoreEnter: false,
  insideStoreName: null,
  storeRobProgress: 0,
  storeRobbed: false,
  ambulanceActive: false,
  emsState: 'none',
  hospitalFade: 0,
  nearbyFoodStore: false,
  friendCompanionName: null,
  remotePlayerCount: 0,
  roomCode: 'BAVON1',
  connected: false,
  district: CITY_THEMES[DEFAULT_SAVE.cityId].districts[0],
  radioStation: DEFAULT_SAVE.radioStation,
  timeMode: DEFAULT_SAVE.timeMode,
  timeLabel: 'Sunset',
  muted: DEFAULT_SAVE.muted,
  voicesEnabled: DEFAULT_SAVE.voicesEnabled,
  orientationMode: DEFAULT_SAVE.orientationMode,
  controlsMode: DEFAULT_SAVE.controlsMode,
  loadingProgress: 0,
  loadingTip: 'Loading city streets...',
  mission: null,
  toast: null,
  stuntBanner: null,
  wastedReason: 'Wasted',
  stats: {
    missionsCompleted: 0,
    stuntsLanded: 0,
    storesRobbed: 0,
    bestCash: DEFAULT_SAVE.cash,
  },
};

const NPC_FRIEND_REPLIES = [
  'Yo! Meet me at Bavon Burger & Grill!',
  'On my way, bro. Save me a shake!',
  'Just dodged a red light downtown lol',
  'Let’s cruise the strip tonight!',
];

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [saveView, setSaveView] = useState<SaveData>(DEFAULT_SAVE);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [weaponWheelOpen, setWeaponWheelOpen] = useState(false);
  const [characterOpen, setCharacterOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [foodMenuOpen, setFoodMenuOpen] = useState(false);
  const [peers, setPeers] = useState<RemotePlayer[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_1',
      fromId: 'npc_nova',
      fromName: 'Nova',
      text: 'Yo! Call me anytime or tap Eat Out to grab burgers together.',
      ts: Date.now(),
      friendsOnly: true,
    },
  ]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new GameEngine(canvasRef.current, (snapshot) => {
      setHud(snapshot);
    });
    engine.setMultiplayerCallbacks({
      onPeers: (list) => setPeers(list),
      onChat: (msg) => setChatMessages((prev) => [...prev.slice(-49), msg]),
      onTogglePhone: () => setPhoneOpen((v) => !v),
      onOpenWeaponWheel: () => setWeaponWheelOpen((v) => !v),
    });
    engineRef.current = engine;
    setSaveView(engine.getSaveData());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Honor user's Screen Orientation preference (Auto / Landscape / Portrait)
  useEffect(() => {
    const orient = screen.orientation as unknown as {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };
    if (!orient) return;
    try {
      if (hud.orientationMode === 'auto') {
        orient.unlock?.();
      } else {
        void orient.lock?.(hud.orientationMode).catch(() => {
          // Browsers outside fullscreen/PWA may decline orientation lock silently
        });
      }
    } catch {
      // Ignore unsupported orientation lock APIs
    }
  }, [hud.orientationMode]);

  const syncSave = useCallback(() => {
    if (engineRef.current) setSaveView(engineRef.current.getSaveData());
  }, []);

  const handleBindMinimap = useCallback((el: HTMLCanvasElement | null) => {
    engineRef.current?.setMinimapCanvas(el);
  }, []);

  const handleJoystick = useCallback((active: boolean, x: number, y: number) => {
    engineRef.current?.setJoystick(active, x, y);
  }, []);

  const handleTouchButton = useCallback(
    (name: 'left' | 'right' | 'gas' | 'brake' | 'drift' | 'fire' | 'punch', pressed: boolean) => {
      engineRef.current?.setTouchButton(name, pressed);
    },
    [],
  );

  const handleSendFriendChat = useCallback(
    (text: string) => {
      if (hud.connected) {
        engineRef.current?.sendFriendChat(text);
      } else {
        // Solo friends-only local crew chat
        setChatMessages((prev) => [
          ...prev.slice(-49),
          {
            id: `self_${Date.now()}`,
            fromId: 'self',
            fromName: 'You',
            text,
            ts: Date.now(),
            self: true,
            friendsOnly: true,
          },
        ]);
        const reply = NPC_FRIEND_REPLIES[Math.floor(Math.random() * NPC_FRIEND_REPLIES.length)];
        window.setTimeout(() => {
          setChatMessages((prev) => [
            ...prev.slice(-49),
            {
              id: `npc_${Date.now()}`,
              fromId: 'npc_nova',
              fromName: 'Nova',
              text: reply,
              ts: Date.now(),
              friendsOnly: true,
            },
          ]);
        }, 650);
      }
    },
    [hud.connected],
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0A0A0D]">
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Hospital blackout transition overlay when EMS delivers player to City General Hospital */}
      {hud.hospitalFade > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-40 flex flex-col items-center justify-center bg-black text-white transition-opacity duration-150"
          style={{ opacity: hud.hospitalFade }}
        >
          <div className="font-display text-4xl sm:text-5xl font-black tracking-wide text-red-400">
            City General Hospital
          </div>
          <p className="mt-2 text-xs sm:text-sm text-white/70">
            Emergency Care Complete · Discharging outside front doors
          </p>
        </div>
      )}

      {hud.mode === 'TITLE' && (
        <TitleScreen
          hud={hud}
          onPlay={(pm, cid) => engineRef.current?.startGame(pm, cid)}
          onSelectCity={(cid) => engineRef.current?.setCity(cid)}
          onOpenGarage={() => {
            syncSave();
            engineRef.current?.openGarage();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenCharacters={() => setCharacterOpen(true)}
        />
      )}

      {hud.mode === 'LOADING' && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end overflow-hidden bg-[#0A0A0D] text-white select-none">
          <img
            src={HERO_IMG}
            alt="Loading Thief Bavon"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55 animate-ken-burns"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0D] via-[#0A0A0D]/55 to-[#0A0A0D]/60" />
          <div className="relative z-10 w-full px-6 pb-10 sm:px-12 sm:pb-12 max-w-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.24em] text-amber-300">
              {hud.cityName}
            </div>
            <h1 className="font-display text-[clamp(2.6rem,8vw,5rem)] font-black uppercase leading-[0.9] tracking-tight text-white drop-shadow-xl">
              Welcome To Thief Bavon
            </h1>
            <p className="mt-2 text-xs sm:text-sm font-medium text-white/75">
              {hud.loadingTip}
            </p>
            <div className="mt-5 h-2 w-full max-w-md overflow-hidden bg-white/15">
              <div
                className="h-full bg-white transition-[width] duration-150"
                style={{ width: `${Math.min(100, Math.round(hud.loadingProgress * 100))}%` }}
              />
            </div>
            <div className="mt-2 font-mono-num text-[11px] uppercase tracking-wider text-white/60">
              Loading {Math.min(100, Math.round(hud.loadingProgress * 100))}%
            </div>
          </div>
        </div>
      )}

      {hud.mode === 'GARAGE' && (
        <GarageModal
          save={saveView}
          onClose={() => engineRef.current?.closeGarage()}
          onBuyUpgrade={(kind) => {
            engineRef.current?.buyUpgrade(kind);
            syncSave();
          }}
          onSelectCar={(car) => {
            engineRef.current?.selectStarterCar(car);
            syncSave();
          }}
          onSelectPaint={(hex) => {
            engineRef.current?.selectPaint(hex);
            syncSave();
          }}
          onPlay={() => engineRef.current?.startGame(hud.playMode, hud.cityId)}
        />
      )}

      {hud.mode === 'PLAYING' && (
        <GameHUD
          hud={hud}
          onBindMinimap={handleBindMinimap}
          onJoystick={handleJoystick}
          onTouchButton={handleTouchButton}
          onContextAction={() => engineRef.current?.triggerContextAction()}
          onStoreRob={() => engineRef.current?.triggerRobButton()}
          onStoreExit={() => engineRef.current?.triggerStoreExit()}
          onJump={() => engineRef.current?.triggerJump()}
          onSlide={() => engineRef.current?.triggerSlide()}
          onToggleCrouch={() => engineRef.current?.toggleCrouch()}
          onOpenWeaponWheel={() => setWeaponWheelOpen(true)}
          onOpenCharacters={() => setCharacterOpen(true)}
          onOpenPhone={() => setPhoneOpen(true)}
          onOpenFoodMenu={() => setFoodMenuOpen(true)}
          onHorn={() => engineRef.current?.honkHorn()}
          onCycleRadio={() => engineRef.current?.cycleRadio()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onOpenSettings={() => setSettingsOpen(true)}
          onPause={() => engineRef.current?.pause()}
        />
      )}

      {phoneOpen && (
        <PhoneModal
          cityName={hud.cityName}
          timeLabel={hud.timeLabel}
          roomCode={hud.roomCode}
          connected={hud.connected}
          peers={peers}
          chatMessages={chatMessages}
          onClose={() => setPhoneOpen(false)}
          onCallFriend={(friend, forFood) => engineRef.current?.summonFriend(friend, forFood)}
          onSendChat={handleSendFriendChat}
          onJoinRoom={(room) => engineRef.current?.joinMultiplayerRoom(room)}
          onLeaveRoom={() => engineRef.current?.leaveMultiplayerRoom()}
          onInviteFood={() => {
            engineRef.current?.sendFriendFoodInvite();
            handleSendFriendChat('Who wants to grab burgers at Bavon Burger & Grill?');
          }}
        />
      )}

      {foodMenuOpen && (
        <FoodMenuModal
          cash={hud.cash}
          companionName={hud.friendCompanionName}
          onOrder={(itemId) => {
            engineRef.current?.buyFood(itemId);
          }}
          onClose={() => setFoodMenuOpen(false)}
        />
      )}

      {weaponWheelOpen && (
        <WeaponWheel
          current={hud.weapon}
          onSelect={(w) => engineRef.current?.setWeapon(w)}
          onClose={() => setWeaponWheelOpen(false)}
        />
      )}

      {characterOpen && (
        <CharacterModal
          current={hud.characterId}
          onSelect={(cid) => engineRef.current?.setCharacter(cid)}
          onClose={() => setCharacterOpen(false)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          graphicsQuality={hud.graphicsQuality}
          softBodyCrash={hud.softBodyCrash}
          voicesEnabled={hud.voicesEnabled}
          muted={hud.muted}
          timeMode={hud.timeMode}
          playMode={hud.playMode}
          cityId={hud.cityId}
          orientationMode={hud.orientationMode}
          controlsMode={hud.controlsMode}
          onSetGraphics={(q) => engineRef.current?.setGraphicsQuality(q)}
          onToggleSoftBodyCrash={() => engineRef.current?.toggleSoftBodyCrash()}
          onToggleVoices={() => engineRef.current?.toggleVoices()}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onCycleTimeMode={() => engineRef.current?.cycleTimeMode()}
          onSetPlayMode={(pm) => engineRef.current?.setPlayMode(pm)}
          onSetCity={(cid) => {
            if (hud.mode === 'PLAYING' || hud.mode === 'PAUSED') {
              setSettingsOpen(false);
            }
            engineRef.current?.setCity(cid);
          }}
          onSetOrientation={(mode) => engineRef.current?.setOrientationMode(mode)}
          onSetControls={(mode) => engineRef.current?.setControlsMode(mode)}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {hud.mode === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
          <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#121218] p-6 text-center text-white shadow-2xl space-y-4">
            <h2 className="font-display text-4xl font-black tracking-wide">Paused</h2>
            <p className="text-xs text-white/60">
              {hud.cityName} · {hud.district} · <span className="font-mono-num">${hud.cash.toLocaleString()}</span>
            </p>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.resume()}
                className="min-h-[48px] rounded-xl bg-white text-sm font-black uppercase tracking-wider text-[#0A0A0D] cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.resume();
                  setPhoneOpen(true);
                }}
                className="min-h-[44px] rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
              >
                Open Phone &amp; Multiplayer
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-sm font-semibold hover:bg-white/10 cursor-pointer"
              >
                Settings &amp; Cities
              </button>
              <button
                type="button"
                onClick={() => setCharacterOpen(true)}
                className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-sm font-semibold hover:bg-white/10 cursor-pointer"
              >
                Switch Character
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="min-h-[44px] rounded-xl border border-white/10 text-sm font-medium text-white/75 hover:bg-white/10 cursor-pointer"
              >
                Launcher
              </button>
            </div>
          </div>
        </div>
      )}

      {(hud.mode === 'WASTED' || hud.mode === 'BUSTED') && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div
            className={`w-full max-w-sm rounded-2xl border bg-[#121218]/95 p-7 text-center text-white shadow-2xl space-y-4 ${
              hud.mode === 'BUSTED' ? 'border-sky-400/40' : 'border-red-500/35'
            }`}
          >
            <div
              className={`font-display text-6xl font-black tracking-wide leading-none ${
                hud.mode === 'BUSTED' ? 'text-sky-400' : 'text-[#FF5A4E]'
              }`}
            >
              {hud.mode}
            </div>
            <p className="text-sm text-white/75">{hud.wastedReason}</p>
            <div className="flex items-center justify-center gap-3 text-xs text-white/60 py-1 font-mono-num">
              <span>Cash ${hud.cash.toLocaleString()}</span>
              <span aria-hidden="true">·</span>
              <span>{hud.stats.storesRobbed} Robberies</span>
              <span aria-hidden="true">·</span>
              <span>{hud.stats.stuntsLanded} Stunts</span>
            </div>
            <div className="flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.startGame(hud.playMode, hud.cityId)}
                className="min-h-[50px] rounded-xl bg-white text-sm font-black uppercase tracking-wider text-[#0A0A0D] cursor-pointer"
              >
                Respawn
              </button>
              <button
                type="button"
                onClick={() => {
                  syncSave();
                  engineRef.current?.openGarage();
                }}
                className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-sm font-semibold hover:bg-white/10 cursor-pointer"
              >
                Open Garage
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className="min-h-[44px] rounded-xl border border-white/10 text-sm font-medium text-white/75 hover:bg-white/10 cursor-pointer"
              >
                Back to Launcher
              </button>
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
