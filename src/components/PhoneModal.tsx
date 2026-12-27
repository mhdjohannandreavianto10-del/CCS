import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Heart,
  Home,
  MessageCircle,
  Music2,
  Phone,
  PhoneCall,
  Search,
  Send,
  Share2,
  Users,
  Utensils,
  Wifi,
  X,
} from 'lucide-react';
import { ChatMessage, DEFAULT_FRIENDS, FriendContact, RemotePlayer } from '../game/types';

type PhoneTab = 'home' | 'dialer' | 'friends' | 'tiklock' | 'goggle' | 'multiplayer';

interface PhoneModalProps {
  cityName: string;
  timeLabel: string;
  roomCode: string;
  connected: boolean;
  peers: RemotePlayer[];
  chatMessages: ChatMessage[];
  onClose: () => void;
  onCallFriend: (friend: FriendContact, forFood: boolean) => void;
  onSendChat: (text: string) => void;
  onJoinRoom: (room: string) => void;
  onLeaveRoom: () => void;
  onInviteFood: () => void;
}

const TIKLOCK_CLIPS = [
  {
    id: 'c1',
    user: '@bavon_drift',
    caption: 'Sliding the Veloce GT through downtown red lights at midnight #ThiefBavon #SoftBody',
    likes: 14200,
    comments: 318,
    bg: 'from-[#FF5A4E] via-[#2B1438] to-[#0B0C16]',
    badge: 'STREET DRIFT',
    sound: 'Midnight Synthwave · Bavon Beats',
  },
  {
    id: 'c2',
    user: '@burger_crew',
    caption: 'Grabbed Double Combos with Nova & Rook at Bavon Burger & Grill after escaping 2 stars',
    likes: 9820,
    comments: 204,
    bg: 'from-[#F97316] via-[#7C2D12] to-[#120B08]',
    badge: 'FOOD VLOG',
    sound: 'Grill Sizzle Lo-Fi · Original Sound',
  },
  {
    id: 'c3',
    user: '@coral_surf',
    caption: 'Crystal water freestyle swimming off East Beach pier before sunset',
    likes: 21500,
    comments: 612,
    bg: 'from-[#06B6D4] via-[#0E7490] to-[#082F49]',
    badge: 'BEACH LIFE',
    sound: 'Ocean Waves Remix · Coral FM',
  },
  {
    id: 'c4',
    user: '@ems_dispatch',
    caption: 'POV: Paramedics pull up with the stretcher after a hit-and-run downtown',
    likes: 33400,
    comments: 1094,
    bg: 'from-[#EF4444] via-[#1E293B] to-[#0F172A]',
    badge: 'CITY CLIPS',
    sound: 'City Siren Drop · Live Audio',
  },
  {
    id: 'c5',
    user: '@marina_nights',
    caption: 'Look at those office skyscrapers lighting up across the bay when night hits',
    likes: 18750,
    comments: 441,
    bg: 'from-[#38BDF8] via-[#1E1B4B] to-[#09090B]',
    badge: 'SKYLINE',
    sound: 'Neon Horizon · Chillwave',
  },
];

const GOGGLE_INDEX = [
  {
    title: 'City General Hospital — ER & Ambulance Bay',
    url: 'goggle.city/hospital',
    keys: ['hospital', 'ems', 'ambulance', 'heal', 'doctor', 'stretcher', 'hurt'],
    snippet: 'Located in the Medical District (south central). If a car hits you, paramedics bring a stretcher, drive you in, and discharge you right outside the front doors.',
  },
  {
    title: 'Bavon Burger & Grill — Open 24/7',
    url: 'goggle.city/bavon-burger',
    keys: ['food', 'burger', 'eat', 'hungry', 'grill', 'shake', 'combo', 'restaurant'],
    snippet: 'Head to the glowing orange FOOD doorway on the main strip! Bring a friend via the Phone app to eat Double Combos, Wings & Berry Shakes together.',
  },
  {
    title: 'Friends Directory — Verified Numbers Only',
    url: 'goggle.city/friends',
    keys: ['phone', 'number', 'call', 'friend', 'nova', 'rook', 'sunny', 'contacts'],
    snippet: 'Only saved friends answer calls: Nova (555-0142), Rook (555-0198), and Sunny (555-0177). Random numbers cannot be reached.',
  },
  {
    title: '4 Enterable Stores — Robbery Guide',
    url: 'goggle.city/stores',
    keys: ['store', 'rob', 'money', 'cash', 'jewel', 'pawn', 'liquor', 'mart'],
    snippet: 'Walk onto any green/pink/amber STORE door mat: SunMart 24/7 ($950), Coral Liquor ($1,100), Palm Pawn ($1,350), and Ocean Jewelers ($2,200).',
  },
  {
    title: 'Multiplayer Rooms & Friends-Only Chat',
    url: 'goggle.city/multiplayer',
    keys: ['multiplayer', 'online', 'room', 'friends', 'chat', 'join', 'coop'],
    snippet: 'Open the Multiplayer app on your phone, enter a shared room code (like BAVON1), and real friends spawn live in your city with friends-only chat.',
  },
  {
    title: 'Traffic Lights & Soft-Body Crashes',
    url: 'goggle.city/traffic',
    keys: ['traffic', 'car', 'crash', 'soft', 'police', 'light', 'drive'],
    snippet: 'Every intersection runs live Green/Yellow/Red signals. Cars deform on impact — toggle Soft-Body Crashes in Settings anytime.',
  },
];

export function PhoneModal({
  cityName,
  timeLabel,
  roomCode,
  connected,
  peers,
  chatMessages,
  onClose,
  onCallFriend,
  onSendChat,
  onJoinRoom,
  onLeaveRoom,
  onInviteFood,
}: PhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('home');
  const [dialValue, setDialValue] = useState('');
  const [callStatus, setCallStatus] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [roomInput, setRoomInput] = useState(roomCode || 'BAVON1');
  const [clipIndex, setClipIndex] = useState(0);
  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');

  const allFriends: FriendContact[] = useMemo(() => {
    const mpFriends: FriendContact[] = peers.map((p) => ({
      id: p.id,
      name: `${p.name} (Online)`,
      number: 'ROOM',
      characterId: p.characterId,
      role: 'Multiplayer Friend',
      status: 'online',
      isFriend: true,
      favoriteFood: 'Double Combo Meal',
    }));
    return [...mpFriends, ...DEFAULT_FRIENDS];
  }, [peers]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return GOGGLE_INDEX;
    const hits = GOGGLE_INDEX.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.snippet.toLowerCase().includes(q) ||
        item.keys.some((k) => q.includes(k)),
    );
    if (hits.length > 0) return hits;
    return [
      {
        title: `Goggle results for "${searchQuery}"`,
        url: `goggle.city/search?q=${encodeURIComponent(searchQuery)}`,
        keys: [],
        snippet: `Showing local guides in ${cityName}. Try searching for "hospital", "food", "friends", "stores", "traffic", or "multiplayer".`,
      },
    ];
  }, [searchQuery, cityName]);

  const handleDialCall = () => {
    const clean = dialValue.replace(/[^0-9]/g, '');
    if (!clean) return;
    const match = DEFAULT_FRIENDS.find((f) => f.number.replace(/[^0-9]/g, '') === clean);
    if (match) {
      setCallStatus(`Connected to ${match.name}! Joining you now...`);
      onCallFriend(match, false);
    } else {
      setCallStatus('Cannot reach random number. Only saved Friends answer!');
    }
  };

  const handleSendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    onSendChat(text);
    setChatInput('');
  };

  const clip = TIKLOCK_CLIPS[clipIndex];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-3 select-none"
      onClick={onClose}
    >
      {/* Sleek smartphone hardware frame */}
      <div
        className="relative flex h-[min(640px,90vh)] w-[min(340px,92vw)] flex-col overflow-hidden rounded-[34px] border-[6px] border-[#26262F] bg-[#0B0C10] text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Status bar + speaker notch */}
        <div className="flex items-center justify-between bg-[#0B0C10] px-5 pt-2.5 pb-1.5 text-[10px] font-bold text-white/80">
          <span className="font-mono-num">{timeLabel}</span>
          <div className="h-3.5 w-16 rounded-full bg-black border border-white/10" />
          <div className="flex items-center gap-1.5">
            <Wifi className={`h-3 w-3 ${connected ? 'text-emerald-400' : 'text-white/45'}`} />
            <span className="font-mono-num">88%</span>
          </div>
        </div>

        {/* App Viewport */}
        <div className="flex-1 overflow-hidden relative flex flex-col">
          {/* HOME SCREEN */}
          {tab === 'home' && (
            <div className="flex flex-1 flex-col justify-between bg-gradient-to-b from-[#171926] via-[#13111C] to-[#0A0A0D] p-5">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300/90">
                  {cityName} OS
                </div>
                <div className="font-display text-3xl font-black leading-none mt-0.5">
                  Bavon Phone
                </div>
                <div className="text-[11px] text-white/55 mt-1">
                  {connected ? `Room ${roomCode} · ${peers.length + 1} online` : 'Local Mode · Join a room for multiplayer'}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 my-auto">
                {[
                  { id: 'dialer' as PhoneTab, label: 'Phone', color: 'bg-emerald-500', Icon: Phone },
                  { id: 'friends' as PhoneTab, label: 'Friends', color: 'bg-sky-500', Icon: MessageCircle },
                  { id: 'multiplayer' as PhoneTab, label: 'Online', color: 'bg-indigo-500', Icon: Users },
                  { id: 'tiklock' as PhoneTab, label: 'TikLock', color: 'bg-gradient-to-br from-pink-500 to-cyan-400', Icon: Music2 },
                  { id: 'goggle' as PhoneTab, label: 'Goggle', color: 'bg-amber-400 text-[#0A0A0D]', Icon: Search },
                  { id: 'food' as const, label: 'Eat Out', color: 'bg-orange-500', Icon: Utensils },
                ].map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      if (app.id === 'food') {
                        onCallFriend(DEFAULT_FRIENDS[0], true);
                        onClose();
                      } else {
                        setTab(app.id);
                      }
                    }}
                    className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform cursor-pointer"
                  >
                    <div className={`flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg ${app.color}`}>
                      <app.Icon className="h-6 w-6" />
                    </div>
                    <span className="text-[11px] font-semibold text-white/85">{app.label}</span>
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-[11px] text-white/70">
                <strong className="text-white">Tip:</strong> Only saved Friends answer calls. Call Nova (<span className="font-mono-num text-amber-300">555-0142</span>) to grab food together!
              </div>
            </div>
          )}

          {/* DIALER & SAVED FRIENDS (NO RANDOM NUMBERS ALLOWED) */}
          {tab === 'dialer' && (
            <div className="flex flex-1 flex-col overflow-hidden bg-[#0E1015] p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-xl font-black">Phone · Friends Only</span>
              </div>

              {/* Saved friend quick call list */}
              <div className="space-y-1.5 overflow-y-auto max-h-[155px] pr-1 mb-3">
                {allFriends.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{f.name}</div>
                      <div className="text-[10px] font-mono-num text-white/55">{f.number} · {f.role}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onCallFriend(f, true);
                          onClose();
                        }}
                        title="Get Food Together"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/85 text-white cursor-pointer"
                      >
                        <Utensils className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCallFriend(f, false);
                          setCallStatus(`Calling ${f.name}... Connected!`);
                        }}
                        title="Call Friend"
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-white cursor-pointer"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Dial readout */}
              <div className="rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-center font-mono-num text-lg font-bold tracking-widest min-h-[40px]">
                {dialValue || <span className="text-white/25 text-xs tracking-normal">Dial friend number (e.g. 555-0142)</span>}
              </div>
              {callStatus && (
                <div className="mt-1.5 text-center text-[10px] font-semibold text-amber-300">
                  {callStatus}
                </div>
              )}

              {/* Keypad */}
              <div className="grid grid-cols-3 gap-1.5 mt-2.5">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', '⌫'].map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setCallStatus(null);
                      if (k === '⌫') setDialValue((v) => v.slice(0, -1));
                      else if (dialValue.length < 10) setDialValue((v) => v + k);
                    }}
                    className="h-10 rounded-xl bg-white/[0.08] hover:bg-white/15 text-sm font-bold cursor-pointer active:scale-95"
                  >
                    {k}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleDialCall}
                className="mt-2.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 text-xs font-black uppercase tracking-wider text-[#07140E] cursor-pointer"
              >
                <PhoneCall className="h-4 w-4" />
                Call
              </button>
            </div>
          )}

          {/* FRIENDS-ONLY CHAT */}
          {tab === 'friends' && (
            <div className="flex flex-1 flex-col overflow-hidden bg-[#0E1015] p-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <div>
                  <div className="font-display text-xl font-black leading-none">Friends Chat</div>
                  <div className="text-[10px] text-emerald-300">
                    Friends Only · {connected ? `${peers.length + 1} in room` : 'NPC Crew Ready'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onInviteFood}
                  className="rounded-lg bg-orange-500/85 px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
                >
                  Invite Food
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 py-3">
                {chatMessages.length === 0 && (
                  <div className="text-center text-xs text-white/45 py-8">
                    No messages yet. Say hi to your friends!
                  </div>
                )}
                {chatMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.self ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[9px] text-white/45 mb-0.5 px-1">{m.fromName}</span>
                    <div
                      className={`max-w-[82%] rounded-2xl px-3 py-1.5 text-xs leading-snug ${
                        m.self
                          ? 'bg-sky-500 text-white rounded-br-sm'
                          : 'bg-white/12 text-white rounded-bl-sm'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-1.5 pt-2 border-t border-white/10">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendChat();
                  }}
                  placeholder="Message friends..."
                  className="flex-1 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={handleSendChat}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500 text-white cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* TIKLOCK (Copyright-Safe Vertical Short Video Parody!) */}
          {tab === 'tiklock' && (
            <div className={`relative flex flex-1 flex-col justify-between bg-gradient-to-b ${clip.bg} p-4`}>
              <div className="flex items-center justify-between text-xs font-black tracking-wider">
                <span className="rounded-md bg-black/45 px-2 py-0.5 text-[10px]">{clip.badge}</span>
                <span className="font-display text-lg tracking-wide">TikLock</span>
                <span className="text-[10px] text-white/70">{clipIndex + 1}/{TIKLOCK_CLIPS.length}</span>
              </div>

              {/* Animated visual focal disc */}
              <div className="my-auto flex flex-col items-center gap-3 text-center">
                <div className="flex h-28 w-28 items-center justify-center rounded-full border-4 border-white/25 bg-black/35 shadow-2xl animate-pulse">
                  <Music2 className="h-11 w-11 text-white" />
                </div>
                <div className="flex items-end gap-1 h-8">
                  {[14, 26, 18, 30, 22, 16, 28].map((h, idx) => (
                    <span
                      key={idx}
                      className="w-1.5 rounded-full bg-white/85 animate-pulse"
                      style={{ height: `${h}px`, animationDelay: `${idx * 90}ms` }}
                    />
                  ))}
                </div>
              </div>

              {/* Creator overlay + action buttons */}
              <div className="flex items-end justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-black">{clip.user}</div>
                  <p className="text-[11px] text-white/85 leading-snug mt-0.5">{clip.caption}</p>
                  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-white/70 truncate">
                    <Music2 className="h-3 w-3 shrink-0" />
                    <span className="truncate">{clip.sound}</span>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2.5 pb-1">
                  <button
                    type="button"
                    onClick={() =>
                      setLikedIds((prev) => ({ ...prev, [clip.id]: !prev[clip.id] }))
                    }
                    className="flex flex-col items-center text-[10px] cursor-pointer"
                  >
                    <Heart
                      className={`h-6 w-6 ${likedIds[clip.id] ? 'fill-pink-500 text-pink-500' : 'text-white'}`}
                    />
                    <span className="font-mono-num">
                      {(clip.likes + (likedIds[clip.id] ? 1 : 0)).toLocaleString()}
                    </span>
                  </button>
                  <div className="flex flex-col items-center text-[10px]">
                    <MessageCircle className="h-5 w-5 text-white" />
                    <span className="font-mono-num">{clip.comments}</span>
                  </div>
                  <Share2 className="h-5 w-5 text-white/85" />
                </div>
              </div>

              {/* Swipe Up / Down controls */}
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setClipIndex((i) => (i - 1 + TIKLOCK_CLIPS.length) % TIKLOCK_CLIPS.length)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 hover:bg-black/70 cursor-pointer"
                  aria-label="Previous clip"
                >
                  <ChevronUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setClipIndex((i) => (i + 1) % TIKLOCK_CLIPS.length)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/45 hover:bg-black/70 cursor-pointer"
                  aria-label="Next clip"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* GOGGLE SEARCH (Parody Web Browser!) */}
          {tab === 'goggle' && (
            <div className="flex flex-1 flex-col overflow-hidden bg-white text-[#111827] p-4">
              <div className="text-center font-display text-3xl font-black tracking-wide mb-2">
                <span className="text-[#2563EB]">G</span>
                <span className="text-[#EF4444]">o</span>
                <span className="text-[#F59E0B]">g</span>
                <span className="text-[#2563EB]">g</span>
                <span className="text-[#10B981]">l</span>
                <span className="text-[#EF4444]">e</span>
              </div>

              <div className="flex items-center gap-2 rounded-full border border-slate-300 bg-slate-50 px-3 py-1.5 mb-3 shadow-inner">
                <Search className="h-4 w-4 text-slate-400 shrink-0" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search hospital, food, friends..."
                  className="w-full bg-transparent text-xs outline-none text-slate-900"
                />
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {searchResults.map((res) => (
                  <div key={res.url} className="border-b border-slate-200 pb-2.5">
                    <div className="text-[10px] text-emerald-700 font-medium truncate">{res.url}</div>
                    <div className="text-xs font-bold text-[#1D4ED8] leading-snug">{res.title}</div>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">{res.snippet}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MULTIPLAYER ROOMS */}
          {tab === 'multiplayer' && (
            <div className="flex flex-1 flex-col overflow-hidden bg-[#0E1015] p-4 space-y-3">
              <div>
                <div className="font-display text-2xl font-black leading-none">Multiplayer</div>
                <div className="text-[11px] text-white/60 mt-0.5">
                  Join the same room code with friends to spawn together live!
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                  maxLength={12}
                  placeholder="ROOM CODE"
                  className="flex-1 rounded-xl border border-white/20 bg-black/50 px-3 py-2 font-mono-num text-xs font-bold uppercase tracking-widest text-white outline-none focus:border-indigo-400"
                />
                {!connected ? (
                  <button
                    type="button"
                    onClick={() => onJoinRoom(roomInput || 'BAVON1')}
                    className="rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-black uppercase text-white cursor-pointer"
                  >
                    Join
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="rounded-xl bg-red-500/80 px-3.5 py-2 text-xs font-black uppercase text-white cursor-pointer"
                  >
                    Leave
                  </button>
                )}
              </div>

              <div className={`rounded-xl border px-3 py-2 text-xs font-semibold ${connected ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300' : 'border-white/10 bg-white/[0.04] text-white/60'}`}>
                {connected ? `Connected to room ${roomCode} · ${peers.length + 1} player(s) live` : 'Not connected — tap Join to go online'}
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/45">Players in Room</div>
                {peers.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] text-white/55">
                    Share code <span className="font-mono-num font-bold text-amber-300">{roomInput || 'BAVON1'}</span> so friends join and appear right on your map!
                  </div>
                ) : (
                  peers.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2">
                      <div>
                        <div className="text-xs font-bold text-sky-300">{p.name}</div>
                        <div className="text-[10px] text-white/55 uppercase">{p.cityId} · HP {p.health}</div>
                      </div>
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    </div>
                  ))
                )}
              </div>

              {connected && (
                <button
                  type="button"
                  onClick={onInviteFood}
                  className="min-h-[40px] rounded-xl bg-orange-500 text-xs font-black uppercase tracking-wider text-white cursor-pointer"
                >
                  Invite Room to Bavon Burger
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bottom Home Bar */}
        <div className="flex items-center justify-around border-t border-white/10 bg-[#0B0C10] px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('home')}
            className={`flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer ${tab === 'home' ? 'bg-white text-[#0B0C10]' : 'text-white/70 hover:text-white'}`}
            aria-label="Phone Home"
          >
            <Home className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setTab('dialer')}
            className={`flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer ${tab === 'dialer' ? 'bg-emerald-500 text-[#07140E]' : 'text-white/70 hover:text-white'}`}
            aria-label="Dialer"
          >
            <Phone className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setTab('tiklock')}
            className={`flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer ${tab === 'tiklock' ? 'bg-pink-500 text-white' : 'text-white/70 hover:text-white'}`}
            aria-label="TikLock"
          >
            <Music2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setTab('goggle')}
            className={`flex h-9 w-9 items-center justify-center rounded-xl cursor-pointer ${tab === 'goggle' ? 'bg-amber-400 text-[#0B0C10]' : 'text-white/70 hover:text-white'}`}
            aria-label="Goggle"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white/85 hover:bg-white/20 cursor-pointer"
            aria-label="Close Phone"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
