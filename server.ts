import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  BannedPlayer,
  BuzzEntry,
  BuzzerStatus,
  ClientRole,
  ClientToServerMessage,
  DirectMessage,
  RoomPlayer,
  RoomSnapshot,
  ScoreLogItem,
  ServerToClientMessage,
  TeamColorKey,
  TeamState,
} from './src/types/trivia.ts';

const SOLO_COLOR_ORDER: TeamColorKey[] = ['amber', 'sky', 'emerald', 'rose', 'indigo', 'orange'];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ConnectedClient {
  ws: WebSocket;
  clientId: string;
  role: ClientRole;
  roomCode: string;
  teamId: string | null;
  playerName: string;
}

interface ServerRoom {
  roomCode: string;
  hostToken: string;
  title: string;
  status: BuzzerStatus;
  roundNumber: number;
  armedAt: number;
  timerDurationSec: number;
  timerEndsAt: number | null;
  pausedRemainingMs: number | null;
  teams: Map<string, TeamState>;
  buzzQueue: BuzzEntry[];
  history: ScoreLogItem[];
  directMessages: DirectMessage[];
  mutedClientIds: Set<string>;
  bannedClientIds: Map<string, string>;
  clients: Map<string, ConnectedClient>;
  timerHandle: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

const rooms = new Map<string, ServerRoom>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  if (rooms.has(code)) {
    return generateRoomCode();
  }
  return code;
}

function getSortedTeams(room: ServerRoom): TeamState[] {
  return Array.from(room.teams.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.name.localeCompare(b.name);
  });
}

function clearRoomTimer(room: ServerRoom): void {
  if (room.timerHandle !== null) {
    clearTimeout(room.timerHandle);
    room.timerHandle = null;
  }
}

function startCountdownIfConfigured(room: ServerRoom, durationMs?: number): void {
  clearRoomTimer(room);
  const ms = durationMs ?? room.timerDurationSec * 1000;
  if (ms <= 0) {
    room.timerEndsAt = null;
    room.pausedRemainingMs = null;
    return;
  }
  room.timerEndsAt = Date.now() + ms;
  room.pausedRemainingMs = null;
  room.timerHandle = setTimeout(() => {
    room.timerHandle = null;
    if (room.status === 'ARMED') {
      room.status = 'LOCKED';
      room.timerEndsAt = null;
      broadcastRoomState(room);
    }
  }, ms);
}

function pauseRoomTimer(room: ServerRoom): void {
  if (room.timerEndsAt !== null) {
    room.pausedRemainingMs = Math.max(0, room.timerEndsAt - Date.now());
    room.timerEndsAt = null;
  }
  clearRoomTimer(room);
}

function resumeRoomTimer(room: ServerRoom): void {
  if (room.pausedRemainingMs !== null && room.pausedRemainingMs > 0) {
    startCountdownIfConfigured(room, room.pausedRemainingMs);
  }
}

function buildSnapshotForClient(room: ServerRoom, client: ConnectedClient): RoomSnapshot {
  let hostConnected = false;
  const players: RoomPlayer[] = [];

  for (const c of room.clients.values()) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    if (c.role === 'host') {
      hostConnected = true;
    } else if (c.role === 'player') {
      const team = c.teamId ? room.teams.get(c.teamId) : undefined;
      players.push({
        clientId: c.clientId,
        name: c.playerName || team?.name || 'Unnamed',
        teamId: team ? team.id : null,
        teamName: team && !team.isSolo ? team.name : null,
        teamColor: team ? team.color : null,
        buzzerMuted: room.mutedClientIds.has(c.clientId),
      });
    }
  }

  players.sort((a, b) => a.name.localeCompare(b.name));

  const bannedPlayers: BannedPlayer[] =
    client.role === 'host'
      ? Array.from(room.bannedClientIds.entries()).map(([clientId, name]) => ({ clientId, name }))
      : [];

  const visibleDirectMessages =
    client.role === 'host'
      ? room.directMessages
      : client.role === 'player' && client.teamId
        ? room.directMessages.filter((m) => m.targetTeamId === client.teamId)
        : [];

  return {
    roomCode: room.roomCode,
    title: room.title,
    hostConnected,
    status: room.status,
    roundNumber: room.roundNumber,
    armedAt: room.armedAt,
    timerDurationSec: room.timerDurationSec,
    timerEndsAt: room.timerEndsAt,
    playerCount: players.length,
    players,
    bannedPlayers,
    directMessages: visibleDirectMessages,
    teams: getSortedTeams(room),
    buzzQueue: room.buzzQueue,
    history: room.history,
    yourClientId: client.clientId,
    yourTeamId: client.teamId,
    yourRole: client.role,
    yourBuzzerMuted: room.mutedClientIds.has(client.clientId),
  };
}

function sendToClient(client: ConnectedClient, msg: ServerToClientMessage): void {
  if (client.ws.readyState === WebSocket.OPEN) {
    client.ws.send(JSON.stringify(msg));
  }
}

function broadcastRoomState(room: ServerRoom): void {
  room.lastActivityAt = Date.now();
  for (const client of room.clients.values()) {
    sendToClient(client, {
      type: 'room:state',
      snapshot: buildSnapshotForClient(room, client),
    });
  }
}

function broadcastBuzzEvent(room: ServerRoom, entry: BuzzEntry): void {
  for (const client of room.clients.values()) {
    sendToClient(client, {
      type: 'room:buzz_event',
      entry,
    });
  }
}

function notifyDirectMessage(room: ServerRoom, entry: DirectMessage): void {
  for (const client of room.clients.values()) {
    const isHostRecipient = entry.senderRole === 'player' && client.role === 'host';
    const isPlayerRecipient =
      entry.senderRole === 'host' &&
      client.role === 'player' &&
      client.teamId === entry.targetTeamId;
    if (isHostRecipient || isPlayerRecipient) {
      sendToClient(client, {
        type: 'room:direct_message',
        entry,
      });
    }
  }
}

function armBuzzers(room: ServerRoom): void {
  clearRoomTimer(room);
  const sorted = getSortedTeams(room);
  sorted.forEach((team, idx) => {
    team.previousRank = idx + 1;
    team.lastDelta = 0;
    team.roundStatus = 'idle';
  });

  if (room.status !== 'ARMED') {
    room.roundNumber += 1;
  }

  room.status = 'ARMED';
  room.buzzQueue = [];
  room.armedAt = Date.now();
  room.pausedRemainingMs = null;
  startCountdownIfConfigured(room);
  broadcastRoomState(room);
}

function leavePreviousTeam(room: ServerRoom, teamId: string | null, clientId: string): void {
  if (!teamId) return;
  const oldTeam = room.teams.get(teamId);
  if (!oldTeam) return;
  oldTeam.members = oldTeam.members.filter((m) => m.clientId !== clientId);
  if (oldTeam.isSolo && oldTeam.members.length === 0) {
    room.teams.delete(oldTeam.id);
    room.buzzQueue = room.buzzQueue.filter((b) => b.teamId !== oldTeam.id);
  }
}

function createOrUpdateSoloEntry(room: ServerRoom, clientId: string, cleanPlayer: string): TeamState {
  const soloId = `solo-${clientId}`;
  const existing = room.teams.get(soloId);
  if (existing) {
    existing.name = cleanPlayer;
    existing.isSolo = true;
    const member = existing.members.find((m) => m.clientId === clientId);
    if (member) {
      member.name = cleanPlayer;
      member.connected = true;
    } else {
      existing.members.push({ clientId, name: cleanPlayer, connected: true });
    }
    return existing;
  }

  const color = SOLO_COLOR_ORDER[room.teams.size % SOLO_COLOR_ORDER.length];
  const soloTeam: TeamState = {
    id: soloId,
    name: cleanPlayer,
    color,
    score: 0,
    previousRank: room.teams.size + 1,
    lastDelta: 0,
    members: [{ clientId, name: cleanPlayer, connected: true }],
    roundStatus: null,
    isSolo: true,
  };
  room.teams.set(soloId, soloTeam);
  return soloTeam;
}

function handleClientMessage(client: ConnectedClient, raw: string): void {
  let msg: ClientToServerMessage;
  try {
    msg = JSON.parse(raw) as ClientToServerMessage;
  } catch {
    sendToClient(client, { type: 'room:error', message: 'Invalid message format.' });
    return;
  }

  const room = rooms.get(client.roomCode);
  if (!room) {
    sendToClient(client, { type: 'room:error', message: 'Room not found or expired.' });
    return;
  }

  room.lastActivityAt = Date.now();

  switch (msg.type) {
    case 'player:join_solo': {
      const cleanPlayer = (msg.playerName ?? '').trim().slice(0, 24);
      if (!cleanPlayer) {
        sendToClient(client, { type: 'room:error', message: 'Please enter your nickname to join.' });
        return;
      }

      const soloId = `solo-${client.clientId}`;
      if (client.teamId && client.teamId !== soloId) {
        leavePreviousTeam(room, client.teamId, client.clientId);
      }

      const soloTeam = createOrUpdateSoloEntry(room, client.clientId, cleanPlayer);
      client.teamId = soloTeam.id;
      client.playerName = cleanPlayer;
      broadcastRoomState(room);
      return;
    }

    case 'team:create': {
      const cleanTeam = msg.teamName.trim().slice(0, 28);
      const cleanPlayer = (msg.playerName ?? '').trim().slice(0, 24);
      if (!cleanPlayer) {
        sendToClient(client, { type: 'room:error', message: 'Please enter your nickname to join.' });
        return;
      }
      if (!cleanTeam) {
        sendToClient(client, { type: 'room:error', message: 'Please enter a team name.' });
        return;
      }

      leavePreviousTeam(room, client.teamId, client.clientId);

      let existingTeam: TeamState | undefined;
      for (const t of room.teams.values()) {
        if (!t.isSolo && t.name.toLowerCase() === cleanTeam.toLowerCase()) {
          existingTeam = t;
          break;
        }
      }

      if (existingTeam) {
        const member = existingTeam.members.find((m) => m.clientId === client.clientId);
        if (member) {
          member.name = cleanPlayer;
          member.connected = true;
        } else {
          existingTeam.members.push({ clientId: client.clientId, name: cleanPlayer, connected: true });
        }
        client.teamId = existingTeam.id;
        client.playerName = cleanPlayer;
      } else {
        const teamId = `team-${crypto.randomUUID().slice(0, 8)}`;
        const newTeam: TeamState = {
          id: teamId,
          name: cleanTeam,
          color: msg.color,
          score: 0,
          previousRank: room.teams.size + 1,
          lastDelta: 0,
          members: [{ clientId: client.clientId, name: cleanPlayer, connected: true }],
          roundStatus: null,
          isSolo: false,
        };
        room.teams.set(teamId, newTeam);
        client.teamId = teamId;
        client.playerName = cleanPlayer;
      }

      broadcastRoomState(room);
      return;
    }

    case 'team:join': {
      const cleanPlayer = (msg.playerName ?? '').trim().slice(0, 24);
      if (!cleanPlayer) {
        sendToClient(client, { type: 'room:error', message: 'Please enter your nickname to join.' });
        return;
      }
      const targetTeam = room.teams.get(msg.teamId);
      if (!targetTeam || targetTeam.isSolo) {
        sendToClient(client, { type: 'room:error', message: 'Selected team no longer exists.' });
        return;
      }

      if (client.teamId && client.teamId !== targetTeam.id) {
        leavePreviousTeam(room, client.teamId, client.clientId);
      }

      const existingMember = targetTeam.members.find((m) => m.clientId === client.clientId);
      if (existingMember) {
        existingMember.name = cleanPlayer;
        existingMember.connected = true;
      } else {
        targetTeam.members.push({ clientId: client.clientId, name: cleanPlayer, connected: true });
      }
      client.teamId = targetTeam.id;
      client.playerName = cleanPlayer;
      broadcastRoomState(room);
      return;
    }

    case 'player:buzz': {
      if (room.status !== 'ARMED') return;
      if (room.mutedClientIds.has(client.clientId)) {
        sendToClient(client, {
          type: 'room:error',
          message: 'Your buzzer has been disabled by the host.',
        });
        return;
      }
      if (!client.teamId) return;
      const team = room.teams.get(client.teamId);
      if (!team) return;

      if (room.buzzQueue.some((b) => b.teamId === team.id)) {
        return;
      }

      const hasActiveAnswerer = room.buzzQueue.some((b) => b.status === 'answering');
      const entry: BuzzEntry = {
        teamId: team.id,
        teamName: team.name,
        playerName: client.playerName || team.name,
        teamColor: team.color,
        elapsedMs: Math.max(0, Date.now() - room.armedAt),
        status: hasActiveAnswerer ? 'waiting' : 'answering',
        isSolo: team.isSolo,
      };

      room.buzzQueue.push(entry);
      if (!hasActiveAnswerer) {
        pauseRoomTimer(room);
      }

      broadcastBuzzEvent(room, entry);
      broadcastRoomState(room);
      return;
    }

    case 'player:send_host_dm': {
      if (client.role !== 'player') return;
      if (!client.teamId) {
        sendToClient(client, {
          type: 'room:error',
          message: 'Enter your nickname before messaging the host.',
        });
        return;
      }
      const team = room.teams.get(client.teamId);
      if (!team) return;

      const cleanText = (msg.text ?? '').trim().slice(0, 200);
      if (!cleanText) return;

      const entry: DirectMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        targetTeamId: team.id,
        targetName: team.name,
        senderRole: 'player',
        senderName: client.playerName || team.name,
        text: cleanText,
        timestamp: Date.now(),
      };
      room.directMessages.push(entry);
      if (room.directMessages.length > 100) {
        room.directMessages = room.directMessages.slice(-100);
      }
      notifyDirectMessage(room, entry);
      broadcastRoomState(room);
      return;
    }

    default: {
      if (client.role !== 'host') {
        sendToClient(client, { type: 'room:error', message: 'Host privileges required.' });
        return;
      }

      switch (msg.type) {
        case 'host:arm_buzzers': {
          armBuzzers(room);
          return;
        }

        case 'host:lock_buzzers': {
          clearRoomTimer(room);
          room.timerEndsAt = null;
          room.pausedRemainingMs = null;
          room.status = 'LOCKED';
          broadcastRoomState(room);
          return;
        }

        case 'host:clear_buzzers': {
          room.buzzQueue = [];
          for (const t of room.teams.values()) {
            t.roundStatus = 'idle';
          }
          if (room.status === 'ARMED') {
            room.armedAt = Date.now();
            startCountdownIfConfigured(room);
          }
          broadcastRoomState(room);
          return;
        }

        case 'host:judge_buzz': {
          const entry = room.buzzQueue.find((b) => b.teamId === msg.teamId);
          const team = room.teams.get(msg.teamId);
          if (!entry || !team) return;

          const sorted = getSortedTeams(room);
          sorted.forEach((t, idx) => {
            t.previousRank = idx + 1;
          });

          if (msg.correct) {
            entry.status = 'correct';
            team.score += 1;
            team.lastDelta = 1;
            team.roundStatus = 'correct';

            room.history.push({
              id: `log-${crypto.randomUUID().slice(0, 8)}`,
              roundNumber: room.roundNumber || 1,
              teamId: team.id,
              teamName: team.name,
              delta: 1,
              reason: 'correct',
              timestamp: Date.now(),
            });

            clearRoomTimer(room);
            room.timerEndsAt = null;
            room.pausedRemainingMs = null;
            room.status = 'LOCKED';
            broadcastRoomState(room);
          } else {
            entry.status = 'wrong';
            team.lastDelta = 0;
            team.roundStatus = 'wrong';

            const hasAnswering = room.buzzQueue.some((b) => b.status === 'answering');
            if (!hasAnswering) {
              const nextWaiting = room.buzzQueue.find((b) => b.status === 'waiting');
              if (nextWaiting) {
                nextWaiting.status = 'answering';
              } else if (room.status === 'ARMED') {
                resumeRoomTimer(room);
              }
            }
            broadcastRoomState(room);
          }
          return;
        }

        case 'host:set_timer': {
          room.timerDurationSec = Math.max(0, Math.min(300, Math.round(msg.timerDurationSec)));
          if (room.status === 'ARMED') {
            startCountdownIfConfigured(room);
          }
          broadcastRoomState(room);
          return;
        }

        case 'host:adjust_score': {
          const team = room.teams.get(msg.teamId);
          if (!team) return;
          const sorted = getSortedTeams(room);
          sorted.forEach((t, idx) => {
            t.previousRank = idx + 1;
          });
          const nextScore = Math.max(0, team.score + msg.delta);
          const actualDelta = nextScore - team.score;
          team.score = nextScore;
          team.lastDelta = actualDelta;
          if (actualDelta !== 0) {
            room.history.push({
              id: `log-${crypto.randomUUID().slice(0, 8)}`,
              roundNumber: room.roundNumber || 1,
              teamId: team.id,
              teamName: team.name,
              delta: actualDelta,
              reason: 'manual',
              timestamp: Date.now(),
            });
          }
          broadcastRoomState(room);
          return;
        }

        case 'host:remove_team': {
          room.teams.delete(msg.teamId);
          room.buzzQueue = room.buzzQueue.filter((b) => b.teamId !== msg.teamId);
          room.directMessages = room.directMessages.filter((m) => m.targetTeamId !== msg.teamId);
          for (const c of room.clients.values()) {
            if (c.teamId === msg.teamId) {
              c.teamId = null;
            }
          }
          broadcastRoomState(room);
          return;
        }

        case 'host:toggle_player_mute': {
          const targetId = msg.clientId;
          if (!targetId || targetId === client.clientId) return;
          if (msg.muted) {
            room.mutedClientIds.add(targetId);
          } else {
            room.mutedClientIds.delete(targetId);
          }
          broadcastRoomState(room);
          return;
        }

        case 'host:ban_player': {
          const targetId = msg.clientId;
          if (!targetId || targetId === client.clientId) return;
          const targetClient = room.clients.get(targetId);
          if (targetClient && targetClient.role === 'host') return;

          let playerName = targetClient?.playerName?.trim() || '';
          for (const team of room.teams.values()) {
            const member = team.members.find((m) => m.clientId === targetId);
            if (member) {
              if (!playerName) playerName = member.name;
              team.members = team.members.filter((m) => m.clientId !== targetId);
              if (team.isSolo && team.members.length === 0) {
                room.teams.delete(team.id);
                room.buzzQueue = room.buzzQueue.filter((b) => b.teamId !== team.id);
                room.directMessages = room.directMessages.filter((m) => m.targetTeamId !== team.id);
              }
            }
          }

          room.mutedClientIds.delete(targetId);
          room.bannedClientIds.set(targetId, playerName || 'Player');

          if (targetClient) {
            sendToClient(targetClient, {
              type: 'room:banned',
              message: 'You have been banned from this room by the host.',
            });
            room.clients.delete(targetId);
            targetClient.ws.close(4003, 'Banned by host');
          }

          broadcastRoomState(room);
          return;
        }

        case 'host:unban_player': {
          const targetId = msg.clientId;
          if (!targetId) return;
          room.bannedClientIds.delete(targetId);
          broadcastRoomState(room);
          return;
        }

        case 'host:send_direct_message': {
          const targetTeam = room.teams.get(msg.targetTeamId);
          if (!targetTeam) return;
          const cleanText = (msg.text ?? '').trim().slice(0, 200);
          if (!cleanText) return;
          const entry: DirectMessage = {
            id: `msg-${crypto.randomUUID().slice(0, 8)}`,
            targetTeamId: targetTeam.id,
            targetName: targetTeam.name,
            senderRole: 'host',
            senderName: 'Host',
            text: cleanText,
            timestamp: Date.now(),
          };
          room.directMessages.push(entry);
          if (room.directMessages.length > 100) {
            room.directMessages = room.directMessages.slice(-100);
          }
          notifyDirectMessage(room, entry);
          broadcastRoomState(room);
          return;
        }

        case 'host:clear_direct_messages': {
          if (msg.targetTeamId) {
            room.directMessages = room.directMessages.filter((m) => m.targetTeamId !== msg.targetTeamId);
          } else {
            room.directMessages = [];
          }
          broadcastRoomState(room);
          return;
        }

        case 'host:end_game': {
          clearRoomTimer(room);
          room.timerEndsAt = null;
          room.pausedRemainingMs = null;
          room.status = 'GAME_OVER';
          broadcastRoomState(room);
          return;
        }

        case 'host:reset_game': {
          clearRoomTimer(room);
          room.status = 'LOCKED';
          room.roundNumber = 0;
          room.timerEndsAt = null;
          room.pausedRemainingMs = null;
          room.buzzQueue = [];
          room.history = [];
          for (const team of room.teams.values()) {
            team.score = 0;
            team.previousRank = 1;
            team.lastDelta = 0;
            team.roundStatus = null;
          }
          broadcastRoomState(room);
          return;
        }
      }
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  app.post('/api/rooms', (req, res) => {
    const body = (req.body || {}) as {
      title?: string;
      timerDurationSec?: number;
    };

    const roomCode = generateRoomCode();
    const hostToken = crypto.randomUUID();

    const room: ServerRoom = {
      roomCode,
      hostToken,
      title: body.title && body.title.trim() ? body.title.trim().slice(0, 60) : 'Live Buzzer Room',
      status: 'LOCKED',
      roundNumber: 0,
      armedAt: Date.now(),
      timerDurationSec: Math.max(0, Math.min(300, Number(body.timerDurationSec ?? 0))),
      timerEndsAt: null,
      pausedRemainingMs: null,
      teams: new Map(),
      buzzQueue: [],
      history: [],
      directMessages: [],
      mutedClientIds: new Set(),
      bannedClientIds: new Map(),
      clients: new Map(),
      timerHandle: null,
      lastActivityAt: Date.now(),
    };

    rooms.set(roomCode, room);
    res.status(201).json({
      roomCode,
      hostToken,
      title: room.title,
    });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'Room not found.' });
      return;
    }
    res.json({
      exists: true,
      roomCode: room.roomCode,
      title: room.title,
      status: room.status,
      teamCount: room.teams.size,
    });
  });

  app.get('/api/rooms/:code/ban-status', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const clientId = String(req.query.clientId || '').trim();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, banned: false });
      return;
    }
    res.json({
      exists: true,
      banned: clientId ? room.bannedClientIds.has(clientId) : false,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let joinedClient: ConnectedClient | null = null;

    ws.on('message', (data) => {
      const raw = typeof data === 'string' ? data : data.toString('utf-8');
      if (!joinedClient) {
        let parsed: ClientToServerMessage;
        try {
          parsed = JSON.parse(raw) as ClientToServerMessage;
        } catch {
          ws.send(JSON.stringify({ type: 'room:error', message: 'Invalid handshake payload.' }));
          return;
        }
        if (parsed.type !== 'join_room') {
          ws.send(JSON.stringify({ type: 'room:error', message: 'Must join a room first.' }));
          return;
        }

        const code = parsed.roomCode.trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'room:error', message: `Room "${code}" was not found.` }));
          return;
        }

        if (parsed.role === 'host') {
          if (!parsed.hostToken || parsed.hostToken !== room.hostToken) {
            ws.send(JSON.stringify({ type: 'room:error', message: 'Invalid host token for this room.' }));
            return;
          }
        }

        const clientId = parsed.clientId || crypto.randomUUID();
        if (parsed.role !== 'host' && room.bannedClientIds.has(clientId)) {
          ws.send(JSON.stringify({
            type: 'room:banned',
            message: 'You have been banned from this room by the host.',
          }));
          ws.close(4003, 'Banned from room');
          return;
        }

        const incomingNick = (parsed.playerName ?? '').trim().slice(0, 24);
        let restoredTeamId: string | null = null;
        let restoredPlayerName = incomingNick;

        for (const team of room.teams.values()) {
          const member = team.members.find((m) => m.clientId === clientId);
          if (member) {
            member.connected = true;
            if (incomingNick) {
              member.name = incomingNick;
              if (team.isSolo) {
                team.name = incomingNick;
              }
            }
            restoredTeamId = team.id;
            restoredPlayerName = member.name;
            break;
          }
        }

        if (!restoredTeamId && parsed.role === 'player' && incomingNick) {
          const soloTeam = createOrUpdateSoloEntry(room, clientId, incomingNick);
          restoredTeamId = soloTeam.id;
          restoredPlayerName = incomingNick;
        }

        joinedClient = {
          ws,
          clientId,
          role: parsed.role,
          roomCode: code,
          teamId: restoredTeamId,
          playerName: restoredPlayerName,
        };

        const existingSocket = room.clients.get(clientId);
        if (existingSocket && existingSocket.ws !== ws && existingSocket.ws.readyState === WebSocket.OPEN) {
          existingSocket.ws.close(1000, 'Reconnected in another session');
        }

        room.clients.set(clientId, joinedClient);
        broadcastRoomState(room);
        return;
      }

      handleClientMessage(joinedClient, raw);
    });

    ws.on('close', () => {
      if (!joinedClient) return;
      const room = rooms.get(joinedClient.roomCode);
      if (!room) return;
      const current = room.clients.get(joinedClient.clientId);
      if (current && current.ws === ws) {
        room.clients.delete(joinedClient.clientId);
        if (joinedClient.teamId) {
          const team = room.teams.get(joinedClient.teamId);
          if (team) {
            const member = team.members.find((m) => m.clientId === joinedClient!.clientId);
            if (member) {
              member.connected = false;
            }
          }
        }
        broadcastRoomState(room);
      }
    });
  });

  setInterval(() => {
    const cutoff = Date.now() - 4 * 60 * 60 * 1000;
    for (const [code, room] of rooms.entries()) {
      if (room.lastActivityAt < cutoff && room.clients.size === 0) {
        clearRoomTimer(room);
        rooms.delete(code);
      }
    }
  }, 15 * 60 * 1000).unref();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`BuzzDeck server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
