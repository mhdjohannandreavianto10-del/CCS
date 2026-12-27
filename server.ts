import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';

interface RemotePeerState {
  id: string;
  name: string;
  room: string;
  cityId: string;
  characterId: string;
  x: number;
  y: number;
  angle: number;
  vehicleKind: string | null;
  vehicleColor: string;
  health: number;
  crouching: boolean;
  downed: boolean;
  inWater: boolean;
  updatedAt: number;
}

interface RoomClient {
  ws: WebSocket;
  peer: RemotePeerState;
}

const PORT = Number(process.env.PORT || 3000);
const isProd = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.use(express.json());

  const rooms = new Map<string, Map<string, RoomClient>>();

  app.get('/api/health', (_req, res) => {
    let totalPlayers = 0;
    for (const r of rooms.values()) totalPlayers += r.size;
    res.json({ ok: true, rooms: rooms.size, players: totalPlayers });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.entries()).map(([code, clients]) => ({
      code,
      count: clients.size,
    }));
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function getRoom(code: string): Map<string, RoomClient> {
    let map = rooms.get(code);
    if (!map) {
      map = new Map<string, RoomClient>();
      rooms.set(code, map);
    }
    return map;
  }

  function broadcast(roomCode: string, payload: unknown, exceptId?: string) {
    const room = rooms.get(roomCode);
    if (!room) return;
    const msg = JSON.stringify(payload);
    for (const [id, client] of room.entries()) {
      if (id === exceptId) continue;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(msg);
      }
    }
  }

  wss.on('connection', (ws) => {
    let joinedRoom = '';
    let clientId = '';

    ws.on('message', (raw) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(data.type || '');

      if (type === 'join') {
        const roomCode = String(data.room || 'BAVON1').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'BAVON1';
        const id = String(data.id || `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

        // Clean up previous room if rejoining
        if (joinedRoom && clientId) {
          const prev = rooms.get(joinedRoom);
          if (prev) {
            prev.delete(clientId);
            broadcast(joinedRoom, { type: 'peer:leave', id: clientId });
            if (prev.size === 0) rooms.delete(joinedRoom);
          }
        }

        joinedRoom = roomCode;
        clientId = id;
        const peer: RemotePeerState = {
          id,
          name: String(data.name || 'Friend').slice(0, 20),
          room: roomCode,
          cityId: String(data.cityId || 'vice'),
          characterId: String(data.characterId || 'nova'),
          x: Number(data.x) || 2400,
          y: Number(data.y) || 1410,
          angle: Number(data.angle) || 0,
          vehicleKind: data.vehicleKind ? String(data.vehicleKind) : null,
          vehicleColor: String(data.vehicleColor || '#F6F1EA'),
          health: Number(data.health) || 100,
          crouching: Boolean(data.crouching),
          downed: Boolean(data.downed),
          inWater: Boolean(data.inWater),
          updatedAt: Date.now(),
        };

        const room = getRoom(roomCode);
        room.set(id, { ws, peer });

        // Send initial room snapshot
        const peers = Array.from(room.values())
          .filter((c) => c.peer.id !== id)
          .map((c) => c.peer);
        ws.send(JSON.stringify({ type: 'room:init', room: roomCode, selfId: id, peers }));

        // Notify others
        broadcast(roomCode, { type: 'peer:join', peer }, id);
        return;
      }

      if (!joinedRoom || !clientId) return;
      const room = rooms.get(joinedRoom);
      const entry = room?.get(clientId);
      if (!entry) return;

      if (type === 'state') {
        entry.peer.x = Number(data.x) || entry.peer.x;
        entry.peer.y = Number(data.y) || entry.peer.y;
        entry.peer.angle = Number(data.angle) || 0;
        entry.peer.characterId = String(data.characterId || entry.peer.characterId);
        entry.peer.name = String(data.name || entry.peer.name).slice(0, 20);
        entry.peer.cityId = String(data.cityId || entry.peer.cityId);
        entry.peer.vehicleKind = data.vehicleKind ? String(data.vehicleKind) : null;
        entry.peer.vehicleColor = String(data.vehicleColor || '#F6F1EA');
        entry.peer.health = Number.isFinite(Number(data.health)) ? Number(data.health) : 100;
        entry.peer.crouching = Boolean(data.crouching);
        entry.peer.downed = Boolean(data.downed);
        entry.peer.inWater = Boolean(data.inWater);
        entry.peer.updatedAt = Date.now();
        broadcast(joinedRoom, { type: 'peer:state', peer: entry.peer }, clientId);
        return;
      }

      if (type === 'chat') {
        const text = String(data.text || '').trim().slice(0, 140);
        if (!text) return;
        const msgPayload = {
          type: 'chat:message',
          id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          fromId: clientId,
          fromName: entry.peer.name,
          text,
          friendsOnly: true,
          ts: Date.now(),
        };
        broadcast(joinedRoom, msgPayload);
        return;
      }

      if (type === 'invite') {
        const activity = String(data.activity || 'food').slice(0, 40);
        broadcast(
          joinedRoom,
          {
            type: 'friend:invite',
            fromId: clientId,
            fromName: entry.peer.name,
            activity,
            x: entry.peer.x,
            y: entry.peer.y,
            ts: Date.now(),
          },
          clientId,
        );
      }
    });

    ws.on('close', () => {
      if (!joinedRoom || !clientId) return;
      const room = rooms.get(joinedRoom);
      if (!room) return;
      room.delete(clientId);
      broadcast(joinedRoom, { type: 'peer:leave', id: clientId });
      if (room.size === 0) rooms.delete(joinedRoom);
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Thief Bavon server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server boot failed:', err);
  process.exit(1);
});
