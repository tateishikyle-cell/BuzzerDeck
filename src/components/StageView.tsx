import React from 'react';
import { Award, Lock, Megaphone, Trophy, Unlock, Zap } from 'lucide-react';
import { getTeamPalette } from '../lib/teamColors.ts';
import type { RoomSnapshot } from '../types/trivia.ts';
import { LeaderboardPanel } from './LeaderboardPanel.tsx';

interface StageViewProps {
  snapshot: RoomSnapshot;
  remainingMs: number | null;
}

export const StageView: React.FC<StageViewProps> = ({ snapshot, remainingMs }) => {
  const remainingSec = remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const totalSec = snapshot.timerDurationSec;
  const progressPct =
    remainingMs !== null && totalSec > 0
      ? Math.max(0, Math.min(100, (remainingMs / (totalSec * 1000)) * 100))
      : 0;

  const activeBuzzer = snapshot.buzzQueue.find((b) => b.status === 'answering');
  const firstElapsed = snapshot.buzzQueue[0]?.elapsedMs ?? 0;

  return (
    <main className="mx-auto max-w-[1400px] px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-6 border-b border-white/10 pb-6">
        <div>
          <p className="text-xs font-semibold text-amber-400">
            Big Screen Live Display · {snapshot.playerCount} {snapshot.playerCount === 1 ? 'Player' : 'Players'} Connected
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            {snapshot.title}
          </h1>
        </div>

        <div className="flex items-center gap-6">
          {snapshot.roundNumber > 0 && (
            <div className="text-right">
              <span className="block text-xs text-slate-400">Current Round</span>
              <span className="font-mono text-xl font-bold text-white tabular-nums">
                Round {snapshot.roundNumber}
              </span>
            </div>
          )}
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 px-5 py-3 text-right">
            <span className="block text-[11px] font-medium text-amber-300">
              Join Room Code
            </span>
            <span className="font-mono text-2xl font-extrabold tracking-widest text-white tabular-nums">
              {snapshot.roomCode}
            </span>
          </div>
        </div>
      </div>

      {snapshot.messages.length > 0 && (
        <section
          aria-label="Host Announcement"
          className="mt-6 flex items-center gap-3 rounded-xl border border-amber-400/35 bg-amber-500/10 px-6 py-4"
        >
          <Megaphone className="h-5 w-5 text-amber-400 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span className="block text-[11px] font-semibold uppercase tracking-wide text-amber-300">
              Message from Host
            </span>
            <p className="text-lg font-semibold text-white break-words">
              {snapshot.messages[snapshot.messages.length - 1].text}
            </p>
          </div>
        </section>
      )}

      {snapshot.status === 'GAME_OVER' ? (
        <section className="mt-10">
          <div className="text-center">
            <Trophy className="mx-auto h-12 w-12 text-amber-400" aria-hidden="true" />
            <h2 className="mt-3 font-display text-4xl font-bold text-white">
              Final Championship Podium
            </h2>
          </div>

          {snapshot.teams.length > 0 && (
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {snapshot.teams.slice(0, 3).map((team, idx) => {
                const palette = getTeamPalette(team.color);
                return (
                  <div
                    key={team.id}
                    className={`rounded-xl border p-6 text-center ${
                      idx === 0
                        ? 'border-amber-400/60 bg-amber-500/12'
                        : 'border-white/12 bg-[#12192B]'
                    }`}
                  >
                    <Award
                      className={`mx-auto h-8 w-8 ${
                        idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-200' : 'text-orange-300'
                      }`}
                      aria-hidden="true"
                    />
                    <p className="mt-2 font-mono text-xs font-bold text-slate-400">
                      #{idx + 1} PLACE
                    </p>
                    <div className="mt-2 flex items-center justify-center gap-2">
                      <span className={`h-3 w-3 rounded-sm ${palette.swatch}`} />
                      <h3 className="font-display text-2xl font-bold text-white">
                        {team.name}
                      </h3>
                    </div>
                    <p className="mt-3 font-mono text-3xl font-extrabold text-amber-400 tabular-nums">
                      {team.score.toLocaleString()} {team.score === 1 ? 'pt' : 'pts'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-8">
            <LeaderboardPanel
              teams={snapshot.teams}
              history={snapshot.history}
              status={snapshot.status}
              buzzQueue={snapshot.buzzQueue}
              playerCount={snapshot.playerCount}
            />
          </div>
        </section>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <section className="rounded-xl border border-white/12 bg-[#12192B] p-8 lg:col-span-7">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-amber-400">
                {snapshot.roundNumber > 0 ? `Round ${snapshot.roundNumber}` : 'Buzzer Stage'}
              </span>
              {snapshot.status === 'ARMED' && remainingSec !== null && (
                <span
                  className={`font-mono text-3xl font-bold tabular-nums ${
                    remainingSec <= 5 ? 'text-rose-400' : 'text-white'
                  }`}
                >
                  {remainingSec}s
                </span>
              )}
            </div>

            {snapshot.status === 'ARMED' && remainingSec !== null && (
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-150 ${
                    remainingSec <= 5 ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {activeBuzzer ? (
              <div className="mt-6 rounded-xl border-2 border-amber-400 bg-amber-500/15 p-8 text-center">
                <Zap className="mx-auto h-10 w-10 text-amber-400" aria-hidden="true" />
                <p className="mt-3 font-mono text-xs font-bold uppercase tracking-widest text-amber-300">
                  Answering Now · {(activeBuzzer.elapsedMs / 1000).toFixed(2)}s
                </p>
                <h2 className="mt-2 font-display text-4xl font-extrabold text-white sm:text-5xl">
                  {activeBuzzer.teamName}
                </h2>
                {!activeBuzzer.isSolo && activeBuzzer.playerName !== activeBuzzer.teamName && (
                  <p className="mt-2 text-base text-slate-300">
                    Buzzed by {activeBuzzer.playerName}
                  </p>
                )}
              </div>
            ) : snapshot.status === 'ARMED' ? (
              <div className="mt-6 flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/8 p-8 text-center">
                <Unlock className="h-12 w-12 text-amber-400" aria-hidden="true" />
                <h2 className="mt-4 font-display text-4xl font-bold text-white">
                  Buzzers Open
                </h2>
                <p className="mt-2 text-base text-slate-300">
                  Tap your buzzer pad or press Spacebar to claim the floor.
                </p>
              </div>
            ) : (
              <div className="mt-6 flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#0B101E] p-8 text-center">
                <Lock className="h-10 w-10 text-slate-500" aria-hidden="true" />
                <h2 className="mt-4 font-display text-3xl font-bold text-white">
                  Buzzers Locked
                </h2>
                <p className="mt-2 text-base text-slate-400">
                  Waiting for the host to arm buzzers for the next round.
                </p>
              </div>
            )}

            {snapshot.buzzQueue.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="text-xs font-semibold text-slate-400">Buzz Order</p>
                <div className="mt-3 space-y-2">
                  {snapshot.buzzQueue.map((b, i) => {
                    const palette = getTeamPalette(b.teamColor);
                    return (
                      <div
                        key={b.teamId}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0B101E] px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-slate-400 tabular-nums">
                            #{i + 1}
                          </span>
                          <span className={`h-2.5 w-2.5 rounded-sm ${palette.swatch}`} />
                          <span className="font-semibold text-white">{b.teamName}</span>
                        </div>
                        <span className="font-mono text-xs text-slate-400 tabular-nums">
                          {(b.elapsedMs / 1000).toFixed(2)}s
                          {i > 0 ? ` (+${b.elapsedMs - firstElapsed}ms)` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          <div className="lg:col-span-5">
            <LeaderboardPanel
              teams={snapshot.teams}
              history={snapshot.history}
              status={snapshot.status}
              buzzQueue={snapshot.buzzQueue}
              playerCount={snapshot.playerCount}
            />
          </div>
        </div>
      )}
    </main>
  );
};
