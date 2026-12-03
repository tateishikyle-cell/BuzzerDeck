import React, { useEffect, useState } from 'react';
import { Hand, Lock, Trophy } from 'lucide-react';
import { getTeamPalette, TEAM_COLOR_LIST } from '../lib/teamColors.ts';
import type { RoomSnapshot, TeamColorKey } from '../types/trivia.ts';
import { LeaderboardPanel } from './LeaderboardPanel.tsx';

interface PlayerViewProps {
  snapshot: RoomSnapshot;
  remainingMs: number | null;
  connected: boolean;
  reconnecting: boolean;
  onCreateTeam: (teamName: string, color: TeamColorKey, playerName: string) => void;
  onJoinTeam: (teamId: string, playerName: string) => void;
  onBuzz: () => void;
}

export const PlayerView: React.FC<PlayerViewProps> = ({
  snapshot,
  remainingMs,
  connected,
  reconnecting,
  onCreateTeam,
  onJoinTeam,
  onBuzz,
}) => {
  const [playerName, setPlayerName] = useState(() => {
    return sessionStorage.getItem('buzzdeck_player_name') || '';
  });
  const [teamName, setTeamName] = useState('');
  const [selectedColor, setSelectedColor] = useState<TeamColorKey>('amber');
  const [switchingTeam, setSwitchingTeam] = useState(false);

  const myTeam = snapshot.teams.find((t) => t.id === snapshot.yourTeamId) ?? null;
  const myRank = myTeam ? snapshot.teams.findIndex((t) => t.id === myTeam.id) + 1 : null;
  const myBuzz = myTeam ? snapshot.buzzQueue.find((b) => b.teamId === myTeam.id) : undefined;
  const myBuzzPos = myTeam ? snapshot.buzzQueue.findIndex((b) => b.teamId === myTeam.id) + 1 : 0;
  const firstElapsed = snapshot.buzzQueue[0]?.elapsedMs ?? 0;

  useEffect(() => {
    if (!myTeam || switchingTeam || snapshot.status !== 'ARMED' || myBuzz) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        onBuzz();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [myTeam, switchingTeam, snapshot.status, myBuzz, onBuzz]);

  const handleSavePlayerName = (val: string) => {
    setPlayerName(val);
    sessionStorage.setItem('buzzdeck_player_name', val);
  };

  const handleCreateTeamSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPlayer = playerName.trim() || 'Player';
    const cleanTeam = teamName.trim();
    if (!cleanTeam) return;
    handleSavePlayerName(cleanPlayer);
    onCreateTeam(cleanTeam, selectedColor, cleanPlayer);
    setSwitchingTeam(false);
  };

  const handleJoinExisting = (teamId: string) => {
    const cleanPlayer = playerName.trim() || 'Player';
    handleSavePlayerName(cleanPlayer);
    onJoinTeam(teamId, cleanPlayer);
    setSwitchingTeam(false);
  };

  if (!myTeam || switchingTeam) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-8">
        <div className="rounded-xl border border-white/12 bg-[#12192B] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
            <div>
              <p className="text-xs font-semibold text-amber-400">
                Room {snapshot.roomCode} · {snapshot.title}
              </p>
              <h1 className="mt-1 font-display text-2xl font-bold text-white">
                {myTeam ? 'Switch or Create Team' : 'Join Your Team Buzzer'}
              </h1>
            </div>
            {myTeam && (
              <button
                type="button"
                onClick={() => setSwitchingTeam(false)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                Back to Buzzer
              </button>
            )}
          </div>

          <div className="mt-5">
            <label htmlFor="player-name-input" className="block text-xs font-medium text-slate-300">
              Your Display Name
            </label>
            <input
              id="player-name-input"
              type="text"
              value={playerName}
              onChange={(e) => handleSavePlayerName(e.target.value)}
              maxLength={24}
              placeholder="e.g. Jordan"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B101E] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {snapshot.teams.length > 0 && (
            <div className="mt-6 border-t border-white/10 pt-5">
              <h2 className="text-xs font-semibold text-slate-300">
                Join an Existing Team
              </h2>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {snapshot.teams.map((t) => {
                  const palette = getTeamPalette(t.color);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleJoinExisting(t.id)}
                      className="flex items-center justify-between rounded-lg border border-white/12 bg-[#0B101E] px-4 py-3 text-left hover:border-amber-400/50 hover:bg-white/[0.03] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`h-3 w-3 shrink-0 rounded-sm ${palette.swatch}`} />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">
                            {t.name}
                          </div>
                          <div className="text-xs text-slate-400 tabular-nums">
                            {t.members.length} {t.members.length === 1 ? 'player' : 'players'} · {t.score} pts
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-amber-400 shrink-0">Join</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleCreateTeamSubmit} className="mt-6 border-t border-white/10 pt-5">
            <h2 className="text-xs font-semibold text-slate-300">
              Or Register a New Team
            </h2>
            <div className="mt-3 space-y-4">
              <div>
                <label htmlFor="new-team-name" className="block text-xs text-slate-400">
                  Team Name
                </label>
                <input
                  id="new-team-name"
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  maxLength={28}
                  placeholder="e.g. Trivia Titans"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B101E] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs text-slate-400">Team Marker</span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {TEAM_COLOR_LIST.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSelectedColor(c.key)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        selectedColor === c.key
                          ? 'border-amber-400 bg-amber-500/15 text-white'
                          : 'border-white/12 bg-[#0B101E] text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-sm ${c.swatch}`} />
                      <span>{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={!teamName.trim()}
                className="w-full rounded-lg bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors"
              >
                Create Team &amp; Open Buzzer
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  const palette = getTeamPalette(myTeam.color);
  const remainingSec = remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const totalSec = snapshot.timerDurationSec;
  const progressPct =
    remainingMs !== null && totalSec > 0
      ? Math.max(0, Math.min(100, (remainingMs / (totalSec * 1000)) * 100))
      : 0;

  return (
    <main className="mx-auto max-w-[1280px] px-6 py-6">
      {/* Team HUD Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-[#12192B] px-5 py-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className={`h-4 w-4 shrink-0 rounded-sm ${palette.swatch}`} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-lg font-bold text-white">
                {myTeam.name}
              </h1>
              <button
                type="button"
                onClick={() => setSwitchingTeam(true)}
                className="text-xs font-medium text-slate-400 hover:text-amber-300 underline-offset-2 hover:underline shrink-0"
              >
                Switch
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Room {snapshot.roomCode} · {myTeam.members.map((m) => m.name).join(', ')}
              {!connected && (
                <span className="text-amber-300">
                  {' '}· {reconnecting ? 'Reconnecting...' : 'Offline'}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 shrink-0">
          <div>
            <span className="block text-[11px] text-slate-400">Rank</span>
            <span className="font-mono text-lg font-bold text-slate-200 tabular-nums">
              #{myRank}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Score</span>
            <span className="font-mono text-xl font-bold text-amber-400 tabular-nums">
              {myTeam.score.toLocaleString()}
            </span>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Tactile Buzzer Pad (7 cols) */}
        <section id="stage-area" className="rounded-xl border border-white/12 bg-[#12192B] p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-amber-400">
              {snapshot.roundNumber > 0 ? `Round ${snapshot.roundNumber}` : snapshot.title}
            </span>
            {snapshot.status === 'ARMED' && remainingSec !== null && (
              <span
                className={`font-mono text-lg font-bold tabular-nums ${
                  remainingSec <= 5 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {remainingSec}s
              </span>
            )}
          </div>

          {snapshot.status === 'ARMED' && remainingSec !== null && (
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full transition-all duration-150 ${
                  remainingSec <= 5 ? 'bg-rose-500' : 'bg-amber-400'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <div className="mt-5">
            {snapshot.status === 'GAME_OVER' ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0B101E] p-8 text-center">
                <Trophy className="h-10 w-10 text-amber-400" aria-hidden="true" />
                <h2 className="mt-3 font-display text-2xl font-bold text-white">
                  Final Standing: #{myRank} ({myTeam.score.toLocaleString()} pts)
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  Match ended by host.
                </p>
              </div>
            ) : snapshot.status === 'LOCKED' ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0B101E] p-8 text-center">
                <Lock className="h-9 w-9 text-slate-500" aria-hidden="true" />
                <h2 className="mt-3 font-display text-2xl font-bold text-white">
                  {myTeam.roundStatus === 'correct'
                    ? 'Point Awarded (+1 pt)'
                    : 'Buzzers Locked'}
                </h2>
                <p className="mt-1.5 text-sm text-slate-400">
                  Wait for the host to arm buzzers for the next round.
                </p>
              </div>
            ) : myBuzz ? (
              <div
                className={`flex min-h-[260px] flex-col items-center justify-center rounded-xl border-2 p-8 text-center ${
                  myBuzz.status === 'answering'
                    ? 'border-emerald-400 bg-emerald-500/15'
                    : myBuzz.status === 'wrong'
                      ? 'border-white/20 bg-white/5'
                      : 'border-sky-400/50 bg-sky-500/12'
                }`}
              >
                <p className="font-display text-3xl font-extrabold text-white">
                  {myBuzz.status === 'answering'
                    ? 'YOU ARE #1 — ANSWER NOW'
                    : myBuzz.status === 'wrong'
                      ? 'NO POINT THIS ROUND'
                      : `QUEUED #${myBuzzPos}`}
                </p>
                <p className="mt-2 font-mono text-sm text-slate-200 tabular-nums">
                  {myBuzz.playerName} buzzed in {(myBuzz.elapsedMs / 1000).toFixed(2)}s
                  {myBuzzPos > 1 ? ` (+${myBuzz.elapsedMs - firstElapsed}ms)` : ''}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={onBuzz}
                className="flex min-h-[260px] w-full flex-col items-center justify-center gap-3 rounded-xl border-2 border-amber-300/70 bg-amber-500 px-6 py-10 text-slate-950 shadow-xl hover:bg-amber-400 active:scale-[0.985] transition-transform"
              >
                <Hand className="h-11 w-11" aria-hidden="true" />
                <span className="font-display text-4xl font-extrabold tracking-tight">
                  BUZZ IN
                </span>
                <span className="text-xs font-bold text-slate-900">
                  Tap pad or press Spacebar · +1 pt if right
                </span>
              </button>
            )}
          </div>
        </section>

        {/* Live Leaderboard (5 cols) */}
        <div className="lg:col-span-5">
          <LeaderboardPanel
            teams={snapshot.teams}
            history={snapshot.history}
            status={snapshot.status}
            buzzQueue={snapshot.buzzQueue}
            yourTeamId={myTeam.id}
            compact
          />
        </div>
      </div>
    </main>
  );
};
