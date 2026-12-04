import { useCallback, useEffect, useRef, useState } from 'react';
import { soundFx } from '../lib/soundFx.ts';
import type {
  BuzzEntry,
  ClientRole,
  ClientToServerMessage,
  RoomSnapshot,
  ServerToClientMessage,
  TeamColorKey,
} from '../types/trivia.ts';

function getOrCreateClientId(roomCode: string, role: ClientRole): string {
  const key = `buzzdeck_client_${roomCode}_${role}`;
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const fresh = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  sessionStorage.setItem(key, fresh);
  return fresh;
}

export interface UseTriviaRoomReturn {
  snapshot: RoomSnapshot | null;
  connected: boolean;
  reconnecting: boolean;
  error: string | null;
  bannedMessage: string | null;
  unbannedReady: boolean;
  lastBuzz: BuzzEntry | null;
  remainingMs: number | null;
  clearError: () => void;
  retryConnect: () => void;
  joinSolo: (playerName: string) => void;
  createTeam: (teamName: string, color: TeamColorKey, playerName: string) => void;
  joinTeam: (teamId: string, playerName: string) => void;
  buzz: () => void;
  sendHostDm: (text: string) => void;
  armBuzzers: () => void;
  lockBuzzers: () => void;
  clearBuzzers: () => void;
  judgeBuzz: (teamId: string, correct: boolean) => void;
  setTimer: (timerDurationSec: number) => void;
  adjustScore: (teamId: string, delta: number) => void;
  removeTeam: (teamId: string) => void;
  togglePlayerMute: (clientId: string, muted: boolean) => void;
  banPlayer: (clientId: string) => void;
  unbanPlayer: (clientId: string) => void;
  sendDirectMessage: (targetTeamId: string, text: string) => void;
  clearDirectMessages: (targetTeamId?: string) => void;
  endGame: () => void;
  resetGame: () => void;
}

export function useTriviaRoom(
  roomCode: string | null,
  role: ClientRole,
  hostToken?: string,
  initialPlayerName?: string
): UseTriviaRoomReturn {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bannedMessage, setBannedMessage] = useState<string | null>(null);
  const [unbannedReady, setUnbannedReady] = useState(false);
  const [lastBuzz, setLastBuzz] = useState<BuzzEntry | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSecondTickRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const bannedRef = useRef(false);

  const retryConnect = useCallback(() => {
    bannedRef.current = false;
    setBannedMessage(null);
    setUnbannedReady(false);
    setError(null);
    setReconnectNonce((n) => n + 1);
  }, []);

  const sendMessage = useCallback((msg: ClientToServerMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    if (!roomCode) {
      bannedRef.current = false;
      setSnapshot(null);
      setConnected(false);
      setReconnecting(false);
      setBannedMessage(null);
      setUnbannedReady(false);
      return;
    }

    let cancelled = false;
    let attempt = 0;
    bannedRef.current = false;
    setBannedMessage(null);
    setUnbannedReady(false);
    const clientId = getOrCreateClientId(roomCode, role);

    const connect = () => {
      if (cancelled) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled) {
          ws.close();
          return;
        }
        attempt = 0;
        setConnected(true);
        setReconnecting(false);
        setError(null);
        const savedNickname =
          initialPlayerName ||
          (role === 'player' ? sessionStorage.getItem('buzzdeck_player_name')?.trim() || undefined : undefined);
        const joinPayload: ClientToServerMessage = {
          type: 'join_room',
          roomCode,
          role,
          clientId,
          hostToken,
          playerName: savedNickname,
        };
        ws.send(JSON.stringify(joinPayload));
      };

      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as ServerToClientMessage;
          if (parsed.type === 'room:state') {
            const nextSnap = parsed.snapshot;
            if (prevStatusRef.current && prevStatusRef.current !== nextSnap.status) {
              if (nextSnap.status === 'GAME_OVER') {
                soundFx.playFanfare();
              }
            }
            prevStatusRef.current = nextSnap.status;
            setSnapshot(nextSnap);
          } else if (parsed.type === 'room:buzz_event') {
            setLastBuzz(parsed.entry);
            soundFx.playBuzz();
          } else if (parsed.type === 'room:direct_message') {
            soundFx.playTick();
          } else if (parsed.type === 'room:banned') {
            bannedRef.current = true;
            setBannedMessage(parsed.message);
            setError(parsed.message);
            setSnapshot(null);
            setConnected(false);
            setReconnecting(false);
          } else if (parsed.type === 'room:error') {
            setError(parsed.message);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (cancelled || bannedRef.current) return;
        setConnected(false);
        setReconnecting(true);
        const delay = Math.min(4000, 500 * Math.pow(1.5, attempt));
        attempt += 1;
        reconnectTimerRef.current = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [roomCode, role, hostToken, initialPlayerName, reconnectNonce]);

  useEffect(() => {
    if (!roomCode || !bannedMessage || role === 'host' || unbannedReady) return;
    let active = true;
    const clientId = getOrCreateClientId(roomCode, role);

    const checkBanStatus = async () => {
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(roomCode)}/ban-status?clientId=${encodeURIComponent(clientId)}`
        );
        if (!active || !res.ok) return;
        const data = (await res.json()) as { exists?: boolean; banned?: boolean };
        if (active && data.exists && !data.banned) {
          setUnbannedReady(true);
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    const interval = setInterval(() => {
      void checkBanStatus();
    }, 1500);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [roomCode, bannedMessage, role, unbannedReady]);

  useEffect(() => {
    if (!snapshot || !snapshot.timerEndsAt || snapshot.status !== 'ARMED') {
      setRemainingMs(null);
      lastSecondTickRef.current = null;
      return;
    }

    const update = () => {
      const left = Math.max(0, (snapshot.timerEndsAt ?? 0) - Date.now());
      setRemainingMs(left);
      const sec = Math.ceil(left / 1000);
      if (sec > 0 && sec <= 5 && lastSecondTickRef.current !== sec) {
        lastSecondTickRef.current = sec;
        soundFx.playTick();
      }
    };

    update();
    const id = setInterval(update, 100);
    return () => clearInterval(id);
  }, [snapshot]);

  const clearError = useCallback(() => setError(null), []);

  const joinSolo = useCallback((playerName: string) => {
    sendMessage({ type: 'player:join_solo', playerName });
  }, [sendMessage]);

  const createTeam = useCallback((teamName: string, color: TeamColorKey, playerName: string) => {
    sendMessage({ type: 'team:create', teamName, color, playerName });
  }, [sendMessage]);

  const joinTeam = useCallback((teamId: string, playerName: string) => {
    sendMessage({ type: 'team:join', teamId, playerName });
  }, [sendMessage]);

  const buzz = useCallback(() => {
    sendMessage({ type: 'player:buzz' });
  }, [sendMessage]);

  const sendHostDm = useCallback((text: string) => {
    sendMessage({ type: 'player:send_host_dm', text });
  }, [sendMessage]);

  const armBuzzers = useCallback(() => {
    sendMessage({ type: 'host:arm_buzzers' });
  }, [sendMessage]);

  const lockBuzzers = useCallback(() => {
    sendMessage({ type: 'host:lock_buzzers' });
  }, [sendMessage]);

  const clearBuzzers = useCallback(() => {
    sendMessage({ type: 'host:clear_buzzers' });
  }, [sendMessage]);

  const judgeBuzz = useCallback((teamId: string, correct: boolean) => {
    if (correct) {
      soundFx.playCorrect();
    } else {
      soundFx.playWrong();
    }
    sendMessage({ type: 'host:judge_buzz', teamId, correct });
  }, [sendMessage]);

  const setTimer = useCallback((timerDurationSec: number) => {
    sendMessage({ type: 'host:set_timer', timerDurationSec });
  }, [sendMessage]);

  const adjustScore = useCallback((teamId: string, delta: number) => {
    sendMessage({ type: 'host:adjust_score', teamId, delta });
  }, [sendMessage]);

  const removeTeam = useCallback((teamId: string) => {
    sendMessage({ type: 'host:remove_team', teamId });
  }, [sendMessage]);

  const togglePlayerMute = useCallback((clientId: string, muted: boolean) => {
    sendMessage({ type: 'host:toggle_player_mute', clientId, muted });
  }, [sendMessage]);

  const banPlayer = useCallback((clientId: string) => {
    sendMessage({ type: 'host:ban_player', clientId });
  }, [sendMessage]);

  const unbanPlayer = useCallback((clientId: string) => {
    sendMessage({ type: 'host:unban_player', clientId });
  }, [sendMessage]);

  const sendDirectMessage = useCallback((targetTeamId: string, text: string) => {
    sendMessage({ type: 'host:send_direct_message', targetTeamId, text });
  }, [sendMessage]);

  const clearDirectMessages = useCallback((targetTeamId?: string) => {
    sendMessage({ type: 'host:clear_direct_messages', targetTeamId });
  }, [sendMessage]);

  const endGame = useCallback(() => {
    sendMessage({ type: 'host:end_game' });
  }, [sendMessage]);

  const resetGame = useCallback(() => {
    sendMessage({ type: 'host:reset_game' });
  }, [sendMessage]);

  return {
    snapshot,
    connected,
    reconnecting,
    error,
    bannedMessage,
    unbannedReady,
    lastBuzz,
    remainingMs,
    clearError,
    retryConnect,
    joinSolo,
    createTeam,
    joinTeam,
    buzz,
    sendHostDm,
    armBuzzers,
    lockBuzzers,
    clearBuzzers,
    judgeBuzz,
    setTimer,
    adjustScore,
    removeTeam,
    togglePlayerMute,
    banPlayer,
    unbanPlayer,
    sendDirectMessage,
    clearDirectMessages,
    endGame,
    resetGame,
  };
}
