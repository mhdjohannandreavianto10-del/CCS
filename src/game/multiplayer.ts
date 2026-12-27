import { ChatMessage, RemotePlayer } from './types';

export interface MultiplayerCallbacks {
  onStatus: (connected: boolean, room: string) => void;
  onPeersChange: (peers: RemotePlayer[]) => void;
  onChat: (msg: ChatMessage) => void;
  onInvite: (fromName: string, activity: string, x: number, y: number) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private cb: MultiplayerCallbacks;
  private peers = new Map<string, RemotePlayer>();
  private selfId: string;
  private room = 'BAVON1';
  private name = 'Bavon';
  private cityId = 'vice';
  private characterId = 'bavon';
  private reconnectTimer: number | null = null;
  private intentionallyClosed = false;
  private connected = false;

  constructor(cb: MultiplayerCallbacks) {
    this.cb = cb;
    const savedId = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('tb_mp_id') : null;
    this.selfId = savedId || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('tb_mp_id', this.selfId);
  }

  getSelfId(): string {
    return this.selfId;
  }

  getRoom(): string {
    return this.room;
  }

  isConnected(): boolean {
    return this.connected;
  }

  getPeers(): RemotePlayer[] {
    return Array.from(this.peers.values());
  }

  connect(roomCode: string, name: string, characterId: string, cityId: string): void {
    this.room = roomCode.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'BAVON1';
    this.name = name.slice(0, 20) || 'Bavon';
    this.characterId = characterId;
    this.cityId = cityId;
    this.intentionallyClosed = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (typeof window === 'undefined') return;
    this.closeSocketOnly();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    let socket: WebSocket;
    try {
      socket = new WebSocket(url);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws = socket;
    socket.onopen = () => {
      this.connected = true;
      this.cb.onStatus(true, this.room);
      socket.send(
        JSON.stringify({
          type: 'join',
          id: this.selfId,
          room: this.room,
          name: this.name,
          characterId: this.characterId,
          cityId: this.cityId,
          x: 2400,
          y: 1410,
        }),
      );
    };

    socket.onmessage = (ev) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      const type = String(data.type || '');
      if (type === 'room:init') {
        this.peers.clear();
        const list = Array.isArray(data.peers) ? (data.peers as RemotePlayer[]) : [];
        for (const p of list) {
          if (p && p.id && p.id !== this.selfId) this.peers.set(p.id, p);
        }
        this.cb.onPeersChange(this.getPeers());
      } else if (type === 'peer:join' || type === 'peer:state') {
        const p = data.peer as RemotePlayer | undefined;
        if (p && p.id && p.id !== this.selfId) {
          this.peers.set(p.id, p);
          this.cb.onPeersChange(this.getPeers());
        }
      } else if (type === 'peer:leave') {
        const id = String(data.id || '');
        if (id && this.peers.delete(id)) {
          this.cb.onPeersChange(this.getPeers());
        }
      } else if (type === 'chat:message') {
        const msg: ChatMessage = {
          id: String(data.id || Date.now()),
          fromId: String(data.fromId || ''),
          fromName: String(data.fromName || 'Friend'),
          text: String(data.text || ''),
          ts: Number(data.ts) || Date.now(),
          self: String(data.fromId || '') === this.selfId,
          friendsOnly: true,
        };
        this.cb.onChat(msg);
      } else if (type === 'friend:invite') {
        this.cb.onInvite(
          String(data.fromName || 'Friend'),
          String(data.activity || 'food'),
          Number(data.x) || 2400,
          Number(data.y) || 1410,
        );
      }
    };

    socket.onclose = () => {
      this.connected = false;
      this.cb.onStatus(false, this.room);
      if (!this.intentionallyClosed) this.scheduleReconnect();
    };

    socket.onerror = () => {
      socket.close();
    };
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.intentionallyClosed) this.openSocket();
    }, 3000);
  }

  sendState(state: {
    x: number;
    y: number;
    angle: number;
    characterId: string;
    name: string;
    cityId: string;
    vehicleKind: string | null;
    vehicleColor: string;
    health: number;
    crouching: boolean;
    downed: boolean;
    inWater: boolean;
  }): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'state', ...state }));
  }

  sendChat(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat', text }));
  }

  sendInvite(activity: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'invite', activity }));
  }

  private closeSocketOnly(): void {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.connected = false;
    this.peers.clear();
    this.closeSocketOnly();
    this.cb.onStatus(false, this.room);
    this.cb.onPeersChange([]);
  }
}
