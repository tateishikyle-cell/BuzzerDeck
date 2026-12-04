import React, { useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  ExternalLink,
  Flag,
  Lock,
  Megaphone,
  RotateCcw,
  Send,
  Trash2,
  Unlock,
  UserX,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { soundFx } from '../lib/soundFx.ts';
import { getTeamPalette } from '../lib/teamColors.ts';
import type { RoomSnapshot } from '../types/trivia.ts';
import { LeaderboardPanel } from './LeaderboardPanel.tsx';

interface HostViewProps {
  snapshot: RoomSnapshot;
  remainingMs: number | null;
  connected: boolean;
  reconnecting: boolean;
  onArmBuzzers: () => void;
  onLockBuzzers: () => void;
  onClearBuzzers: () => void;
  onJudgeBuzz: (teamId: string, correct: boolean) => void;
  onSetTimer: (timerDurationSec: number) => void;
  onAdjustScore: (teamId: string, delta: number) => void;
  onRemoveTeam: (teamId: string) => void;
  onTogglePlayerMute: (clientId: string, muted: boolean) => void;
  onBanPlayer: (clientId: string) => void;
  onUnbanPlayer: (clientId: string) => void;
  onSendMessage: (text: string) => void;
  onClearMessages: () => void;
  onEndGame: () => void;
  onResetGame: () => void;
}

export const HostView: React.FC<HostViewProps> = ({
  snapshot,
  remainingMs,
  connected,
  reconnecting,
  onArmBuzzers,
  onLockBuzzers,
  onClearBuzzers,
  onJudgeBuzz,
  onSetTimer,
  onAdjustScore,
  onRemoveTeam,
  onTogglePlayerMute,
  onBanPlayer,
  onUnbanPlayer,
  onSendMessage,
  onClearMessages,
  onEndGame,
  onResetGame,
}) => {
  const [copiedType, setCopiedType] = useState<'code' | 'player' | 'stage' | null>(null);
  const [muted, setMuted] = useState(() => soundFx.isMuted());
  const [messageInput, setMessageInput] = useState('');

  const playerUrl = `${window.location.origin}/?room=${snapshot.roomCode}&role=player`;
  const stageUrl = `${window.location.origin}/?room=${snapshot.roomCode}&role=stage`;

  const copyText = async (text: string, type: 'code' | 'player' | 'stage') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard fallback
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFx.setMuted(next);
  };

  const firstElapsed = snapshot.buzzQueue[0]?.elapsedMs ?? 0;
  const remainingSec = remainingMs !== null ? Math.ceil(remainingMs / 1000) : null;
  const totalSec = snapshot.timerDurationSec;
  const progressPct =
    remainingMs !== null && totalSec > 0
      ? Math.max(0, Math.min(100, (remainingMs / (totalSec * 1000)) * 100))
      : 0;

  return (
    <main className="mx-auto max-w-[1400px] px-6 py-6">
      {/* Room Invite Strip */}
      <section
        id="room-controls"
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#12192B] px-5 py-4"
      >
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <p className="text-xs text-slate-400">Room Code</p>
            <div className="mt-0.5 flex items-center gap-2">
              <span className="font-mono text-2xl font-bold tracking-widest text-amber-400 tabular-nums">
                {snapshot.roomCode}
              </span>
              <button
                type="button"
                onClick={() => void copyText(snapshot.roomCode, 'code')}
                className="inline-flex items-center gap-1 rounded border border-white/12 px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                {copiedType === 'code' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                <span>{copiedType === 'code' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          </div>

          <div className="hidden h-9 w-px bg-white/10 sm:block" aria-hidden="true" />

          <div>
            <h1 className="font-display text-lg font-bold text-white">
              {snapshot.title}
            </h1>
            <p className="text-xs text-slate-400 tabular-nums">
              Host Controls · {snapshot.playerCount} {snapshot.playerCount === 1 ? 'player' : 'players'} · Round {snapshot.roundNumber}
              {!connected && (
                <span className="text-amber-300">
                  {' '}· {reconnecting ? 'Reconnecting...' : 'Offline'}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void copyText(playerUrl, 'player')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B101E] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedType === 'player' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedType === 'player' ? 'Player Link Copied' : 'Copy Player Link'}</span>
          </button>

          <a
            href={playerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B101E] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Player Tab</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <a
            href={stageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B101E] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open Big Screen</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0B101E] text-slate-200 hover:bg-white/10 transition-colors"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-amber-400" />}
          </button>
        </div>
      </section>

      {/* Main 2-Column Host Workspace */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left: Simple Buzzer Stage & Right/Wrong Buttons (7 cols) */}
        <div id="stage-area" className="space-y-6 lg:col-span-7">
          <section className="rounded-xl border border-white/12 bg-[#12192B] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-amber-400">
                  {snapshot.status === 'ARMED'
                    ? 'Buzzers Open'
                    : snapshot.status === 'GAME_OVER'
                      ? 'Game Ended'
                      : 'Buzzers Locked'}
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">
                  {snapshot.roundNumber > 0 ? `Round ${snapshot.roundNumber}` : 'Ready to Start'}
                </h2>
              </div>

              <div className="flex items-center gap-3">
                {snapshot.status === 'ARMED' && remainingSec !== null && (
                  <span
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      remainingSec <= 5 ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {remainingSec}s
                  </span>
                )}
                <div className="flex items-center gap-2">
                  <label htmlFor="host-time-limit" className="text-xs text-slate-400">
                    Time Limit
                  </label>
                  <select
                    id="host-time-limit"
                    value={snapshot.timerDurationSec}
                    onChange={(e) => onSetTimer(Number(e.target.value))}
                    className="rounded-lg border border-white/15 bg-[#0B101E] px-3 py-2 text-xs font-medium text-white focus:border-amber-400 focus:outline-none"
                  >
                    <option value={0}>No limit</option>
                    <option value={10}>10 sec</option>
                    <option value={15}>15 sec</option>
                    <option value={20}>20 sec</option>
                    <option value={30}>30 sec</option>
                    <option value={45}>45 sec</option>
                    <option value={60}>60 sec</option>
                  </select>
                </div>
              </div>
            </div>

            {snapshot.status === 'ARMED' && remainingSec !== null && (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-150 ${
                    remainingSec <= 5 ? 'bg-rose-500' : 'bg-amber-400'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}

            {/* Arm / Lock / Clear */}
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {snapshot.status !== 'ARMED' ? (
                <button
                  type="button"
                  onClick={onArmBuzzers}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors sm:col-span-2"
                >
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  <span>Arm Buzzers</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLockBuzzers}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-500/45 bg-rose-500/15 px-5 py-3.5 text-sm font-bold text-rose-200 hover:bg-rose-500/25 transition-colors sm:col-span-2"
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Lock Buzzers</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClearBuzzers}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0B101E] px-4 py-3.5 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            {/* Live Buzz Queue with Right (+1) / Wrong (0) */}
            <div className="mt-6 border-t border-white/10 pt-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">
                  Buzz Queue
                </h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {snapshot.buzzQueue.length} buzzed
                </span>
              </div>

              {snapshot.buzzQueue.length === 0 ? (
                <div className="mt-3 rounded-lg border border-dashed border-white/15 bg-[#0B101E] px-4 py-8 text-center">
                  <Zap className="mx-auto h-6 w-6 text-slate-500" aria-hidden="true" />
                  <p className="mt-2 text-xs font-medium text-slate-300">
                    {snapshot.status === 'ARMED'
                      ? 'Waiting for someone to buzz in...'
                      : 'Click "Arm Buzzers" to open the round.'}
                  </p>
                </div>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {snapshot.buzzQueue.map((entry, idx) => {
                    const palette = getTeamPalette(entry.teamColor);
                    const isAnswering = entry.status === 'answering';
                    const gapMs = entry.elapsedMs - firstElapsed;

                    return (
                      <div
                        key={entry.teamId}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3.5 ${
                          isAnswering
                            ? 'border-amber-400/65 bg-amber-500/12'
                            : entry.status === 'correct'
                              ? 'border-emerald-400/50 bg-emerald-500/12'
                              : 'border-white/10 bg-[#0B101E]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-sm font-bold text-slate-300 tabular-nums">
                            #{idx + 1}
                          </span>
                          <span className={`h-3 w-3 shrink-0 rounded-sm ${palette.swatch}`} />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-base font-bold text-white">
                                {entry.teamName}
                              </span>
                              {!entry.isSolo && entry.playerName !== entry.teamName && (
                                <span className="text-xs text-slate-400">
                                  ({entry.playerName})
                                </span>
                              )}
                            </div>
                            <p className="font-mono text-xs text-slate-400 tabular-nums">
                              {(entry.elapsedMs / 1000).toFixed(2)}s
                              {idx > 0 ? ` · +${gapMs}ms` : ' · First'}
                            </p>
                          </div>
                        </div>

                        {entry.status === 'answering' || entry.status === 'waiting' ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onJudgeBuzz(entry.teamId, true)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
                            >
                              <Check className="h-4 w-4" aria-hidden="true" />
                              <span>Right (+1 pt)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onJudgeBuzz(entry.teamId, false)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                              <span>Wrong (No pt)</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              entry.status === 'correct'
                                ? 'text-emerald-300'
                                : 'text-slate-400'
                            }`}
                          >
                            {entry.status === 'correct' ? 'Given +1 pt' : 'No point'}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={onResetGame}
                className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Scores</span>
              </button>

              <button
                type="button"
                onClick={onEndGame}
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 transition-colors"
              >
                <Flag className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>End &amp; Show Podium</span>
              </button>
            </div>
          </section>

          {/* Host-Only Contestant Messaging */}
          <section className="rounded-xl border border-white/12 bg-[#12192B] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                <h3 className="font-display text-base font-bold text-white">
                  Message Contestants
                </h3>
              </div>
              {snapshot.messages.length > 0 && (
                <button
                  type="button"
                  onClick={onClearMessages}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Only the host can send announcements to players and the big screen.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = messageInput.trim();
                if (!clean) return;
                onSendMessage(clean);
                setMessageInput('');
              }}
              className="mt-4 flex flex-col gap-2.5 sm:flex-row"
            >
              <label htmlFor="host-message-input" className="sr-only">
                Message to contestants
              </label>
              <input
                id="host-message-input"
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                maxLength={200}
                placeholder="Type an announcement for contestants..."
                className="flex-1 rounded-lg border border-white/15 bg-[#0B101E] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!messageInput.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Send Message</span>
              </button>
            </form>

            {snapshot.messages.length > 0 && (
              <div className="mt-4 max-h-40 space-y-2 overflow-y-auto border-t border-white/10 pt-3">
                {[...snapshot.messages].reverse().map((m) => (
                  <div
                    key={m.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-white/10 bg-[#0B101E] px-3.5 py-2.5"
                  >
                    <p className="text-xs text-slate-100 break-words">{m.text}</p>
                    <span className="font-mono text-[11px] text-slate-500 shrink-0 tabular-nums">
                      {new Date(m.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right: Real-Time Leaderboard & Players Moderation (5 cols) */}
        <div className="space-y-6 lg:col-span-5">
          <LeaderboardPanel
            teams={snapshot.teams}
            history={snapshot.history}
            status={snapshot.status}
            buzzQueue={snapshot.buzzQueue}
            playerCount={snapshot.playerCount}
            isHost
            onAdjustScore={onAdjustScore}
            onRemoveTeam={onRemoveTeam}
          />

          <section className="rounded-xl border border-white/10 bg-[#12192B]">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-white">
                  Players
                </h2>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {snapshot.playerCount} connected
              </span>
            </div>

            {snapshot.players.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-xs font-medium text-slate-300">No players connected</p>
                <p className="mt-1 text-xs text-slate-400">
                  Connected players appear here with buzzer and room ban controls.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/8">
                {snapshot.players.map((p) => {
                  const palette = p.teamColor ? getTeamPalette(p.teamColor) : null;
                  return (
                    <div
                      key={p.clientId}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {palette && (
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${palette.swatch}`} />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-white">
                              {p.name}
                            </span>
                            {p.buzzerMuted && (
                              <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                                Buzzer Banned
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">
                            {p.teamName ? `Team: ${p.teamName}` : p.teamId ? 'Solo' : 'Entering nickname'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onTogglePlayerMute(p.clientId, !p.buzzerMuted)}
                          title={p.buzzerMuted ? 'Allow player to buzz again' : 'Ban player from using buzzer'}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            p.buzzerMuted
                              ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                              : 'border-white/12 bg-[#0B101E] text-slate-200 hover:border-amber-400/50 hover:text-amber-300'
                          }`}
                        >
                          <Ban className="h-3 w-3" aria-hidden="true" />
                          <span>{p.buzzerMuted ? 'Allow Buzzer' : 'Ban Buzzer'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onBanPlayer(p.clientId)}
                          title="Ban player from the room"
                          className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
                        >
                          <UserX className="h-3 w-3" aria-hidden="true" />
                          <span>Ban Room</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {snapshot.bannedPlayers.length > 0 && (
              <div className="border-t border-white/10 px-5 py-3.5">
                <p className="text-xs font-semibold text-slate-400">
                  Banned from Room ({snapshot.bannedPlayers.length})
                </p>
                <div className="mt-2 space-y-1.5">
                  {snapshot.bannedPlayers.map((bp) => (
                    <div
                      key={bp.clientId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0B101E] px-3 py-2 text-xs"
                    >
                      <span className="truncate text-slate-300">{bp.name}</span>
                      <button
                        type="button"
                        onClick={() => onUnbanPlayer(bp.clientId)}
                        className="font-semibold text-amber-400 hover:text-amber-300 shrink-0"
                      >
                        Unban
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
