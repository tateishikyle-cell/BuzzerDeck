import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { HomeView, type CreateRoomPayload } from './components/HomeView.tsx';
import { HostView } from './components/HostView.tsx';
import { PlayerView } from './components/PlayerView.tsx';
import { StageView } from './components/StageView.tsx';
import { TopBar } from './components/TopBar.tsx';
import { useTriviaRoom } from './hooks/useTriviaRoom.ts';
import type { ClientRole } from './types/trivia.ts';

interface ActiveSession {
  roomCode: string;
  role: ClientRole;
  hostToken?: string;
  playerName?: string;
}

function getInitialSessionFromUrl(): ActiveSession | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const room = params.get('room')?.trim().toUpperCase();
  if (!room) return null;
  const rawRole = params.get('role');
  const savedHostToken = sessionStorage.getItem(`buzzdeck_host_${room}`) || undefined;
  const role: ClientRole =
    rawRole === 'stage'
      ? 'stage'
      : rawRole === 'host' && savedHostToken
        ? 'host'
        : rawRole === 'player'
          ? 'player'
          : savedHostToken
            ? 'host'
            : 'player';

  return {
    roomCode: room,
    role,
    hostToken: role === 'host' ? savedHostToken : undefined,
    playerName: sessionStorage.getItem('buzzdeck_player_name') || undefined,
  };
}

export default function App() {
  const [session, setSession] = useState<ActiveSession | null>(() => getInitialSessionFromUrl());
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const {
    snapshot,
    connected,
    reconnecting,
    error: socketError,
    bannedMessage,
    unbannedReady,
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
  } = useTriviaRoom(
    session?.roomCode ?? null,
    session?.role ?? 'player',
    session?.hostToken,
    session?.playerName
  );

  useEffect(() => {
    const url = new URL(window.location.href);
    if (session) {
      url.searchParams.set('room', session.roomCode);
      url.searchParams.set('role', session.role);
    } else {
      url.searchParams.delete('room');
      url.searchParams.delete('role');
    }
    window.history.replaceState({}, '', url.toString());
  }, [session]);

  const handleCreateRoom = async (payload?: CreateRoomPayload) => {
    setCreatingRoom(true);
    setJoinError(null);
    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload ?? {}),
      });
      if (!res.ok) {
        throw new Error('Could not create room.');
      }
      const data = (await res.json()) as { roomCode: string; hostToken: string };
      sessionStorage.setItem(`buzzdeck_host_${data.roomCode}`, data.hostToken);
      setSession({
        roomCode: data.roomCode,
        role: 'host',
        hostToken: data.hostToken,
      });
    } catch {
      setJoinError('Unable to create buzzer room right now. Please try again.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinRoom = async (roomCode: string, role: ClientRole, nickname?: string) => {
    setJoinError(null);
    if (role === 'player' && (!nickname || !nickname.trim())) {
      setJoinError('Please enter your nickname to join.');
      return;
    }
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}`);
      if (!res.ok) {
        setJoinError(`Room "${roomCode}" was not found. Check the code with your host.`);
        return;
      }
      const savedHostToken = sessionStorage.getItem(`buzzdeck_host_${roomCode}`) || undefined;
      setSession({
        roomCode,
        role,
        hostToken: role === 'host' ? savedHostToken : undefined,
        playerName: nickname?.trim() || undefined,
      });
    } catch {
      setJoinError('Network error checking room code. Please try again.');
    }
  };

  const handleLeaveRoom = () => {
    clearError();
    setSession(null);
  };

  const handleJumpToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B101E] text-[#F4F6FA]">
      <TopBar
        inRoom={Boolean(session)}
        onNavigateHome={handleLeaveRoom}
        onJumpToSection={handleJumpToSection}
        onQuickHost={() => void handleCreateRoom()}
        onLeaveRoom={handleLeaveRoom}
      />

      {socketError && (
        <div
          role="alert"
          className="mx-auto mt-4 flex max-w-[1400px] items-center justify-between gap-4 px-6"
        >
          <div className="flex w-full items-center justify-between gap-4 rounded-lg border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs font-medium text-rose-200">
            <span>{socketError}</span>
            <div className="flex items-center gap-3 shrink-0">
              {session && !snapshot && (
                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="underline hover:text-white"
                >
                  Return Home
                </button>
              )}
              <button
                type="button"
                onClick={clearError}
                aria-label="Dismiss error"
                className="text-rose-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {!session && (
        <>
          <HomeView
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            creatingRoom={creatingRoom}
            joinError={joinError}
          />
          <footer className="border-t border-white/10 py-8">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 text-xs text-slate-500">
              <span>BuzzDeck · Simple Live Buzzer</span>
              <span>Real-time WebSocket buzzers &amp; leaderboards</span>
            </div>
          </footer>
        </>
      )}

      {session && !snapshot && (
        <main className="mx-auto max-w-xl px-6 py-20 text-center">
          <div className="rounded-xl border border-white/10 bg-[#12192B] p-8">
            <p className="font-mono text-sm font-semibold text-amber-400">
              Room {session.roomCode}
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold text-white">
              {unbannedReady
                ? 'You Have Been Unbanned'
                : bannedMessage
                  ? 'Banned from Room'
                  : socketError
                    ? 'Could not connect to room'
                    : 'Connecting to buzzer room...'}
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              {unbannedReady
                ? 'The host unbanned you. Choose whether to rejoin the room or return home.'
                : bannedMessage
                  ? bannedMessage
                  : socketError
                    ? 'Verify the room code or start a fresh buzzer room from the home screen.'
                    : 'Syncing players, buzzer state, and live standings.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {bannedMessage && (
                <button
                  type="button"
                  onClick={retryConnect}
                  className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  {unbannedReady ? 'Rejoin Room' : 'Try Rejoining'}
                </button>
              )}
              <button
                type="button"
                onClick={handleLeaveRoom}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
              >
                Back to Home
              </button>
            </div>
          </div>
        </main>
      )}

      {session && snapshot && session.role === 'host' && (
        <HostView
          snapshot={snapshot}
          remainingMs={remainingMs}
          connected={connected}
          reconnecting={reconnecting}
          onArmBuzzers={armBuzzers}
          onLockBuzzers={lockBuzzers}
          onClearBuzzers={clearBuzzers}
          onJudgeBuzz={judgeBuzz}
          onSetTimer={setTimer}
          onAdjustScore={adjustScore}
          onRemoveTeam={removeTeam}
          onTogglePlayerMute={togglePlayerMute}
          onBanPlayer={banPlayer}
          onUnbanPlayer={unbanPlayer}
          onSendDirectMessage={sendDirectMessage}
          onClearDirectMessages={clearDirectMessages}
          onEndGame={endGame}
          onResetGame={resetGame}
        />
      )}

      {session && snapshot && session.role === 'player' && (
        <PlayerView
          snapshot={snapshot}
          remainingMs={remainingMs}
          connected={connected}
          reconnecting={reconnecting}
          onJoinSolo={joinSolo}
          onCreateTeam={createTeam}
          onJoinTeam={joinTeam}
          onBuzz={buzz}
          onSendHostDm={sendHostDm}
        />
      )}

      {session && snapshot && session.role === 'stage' && (
        <StageView snapshot={snapshot} remainingMs={remainingMs} />
      )}
    </div>
  );
}
