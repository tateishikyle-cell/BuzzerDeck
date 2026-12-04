import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDown, ArrowUp, Check, MessageSquare, Minus, Plus, Send, Trash2, Trophy, X } from 'lucide-react';
import { getTeamPalette } from '../lib/teamColors.ts';
import type { BuzzEntry, BuzzerStatus, DirectMessage, ScoreLogItem, TeamState } from '../types/trivia.ts';

interface LeaderboardPanelProps {
  teams: TeamState[];
  history: ScoreLogItem[];
  status: BuzzerStatus;
  buzzQueue: BuzzEntry[];
  playerCount?: number;
  directMessages?: DirectMessage[];
  yourTeamId?: string | null;
  isHost?: boolean;
  compact?: boolean;
  onAdjustScore?: (teamId: string, delta: number) => void;
  onRemoveTeam?: (teamId: string) => void;
  onSendDirectMessage?: (targetTeamId: string, text: string) => void;
  onClearDirectMessages?: (targetTeamId?: string) => void;
}

export const LeaderboardPanel: React.FC<LeaderboardPanelProps> = ({
  teams,
  history,
  status,
  buzzQueue,
  playerCount,
  directMessages = [],
  yourTeamId,
  isHost = false,
  compact = false,
  onAdjustScore,
  onRemoveTeam,
  onSendDirectMessage,
  onClearDirectMessages,
}) => {
  const [tab, setTab] = useState<'standings' | 'log'>('standings');
  const [openMessageTeamId, setOpenMessageTeamId] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState('');

  return (
    <section
      id="leaderboard-area"
      aria-label="Real-Time Leaderboard"
      className="rounded-xl border border-white/10 bg-[#12192B]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Trophy className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold tracking-tight text-white">
            Live Leaderboard
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">
            · {playerCount !== undefined
              ? `${playerCount} ${playerCount === 1 ? 'player' : 'players'}`
              : `${teams.length} active`}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#0B101E] p-1">
          <button
            type="button"
            onClick={() => setTab('standings')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'standings'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Standings
          </button>
          <button
            type="button"
            onClick={() => setTab('log')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === 'log'
                ? 'bg-slate-800 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Score Log ({history.length})
          </button>
        </div>
      </div>

      {tab === 'standings' ? (
        <div className="divide-y divide-white/8">
          {teams.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-300">No players connected yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Share the room code or player link to bring players onto the board.
              </p>
            </div>
          ) : (
            teams.map((team, idx) => {
              const rank = idx + 1;
              const rankDiff = team.previousRank > 0 ? team.previousRank - rank : 0;
              const palette = getTeamPalette(team.color);
              const isSelf = yourTeamId === team.id;
              const buzzEntry = buzzQueue.find((b) => b.teamId === team.id);
              const connectedCount = team.members.filter((m) => m.connected).length;

              let statusText: string | null = null;
              let statusTone = 'text-slate-400';

              if (status === 'ARMED' && buzzEntry) {
                if (buzzEntry.status === 'answering') {
                  statusText = 'Answering now';
                  statusTone = 'text-amber-300';
                } else if (buzzEntry.status === 'waiting') {
                  const pos = buzzQueue.findIndex((b) => b.teamId === team.id) + 1;
                  statusText = `Queued #${pos}`;
                  statusTone = 'text-sky-300';
                } else if (buzzEntry.status === 'wrong') {
                  statusText = 'No point';
                  statusTone = 'text-slate-400';
                }
              } else if (team.roundStatus === 'correct') {
                statusText = '+1 pt';
                statusTone = 'text-emerald-300';
              } else if (team.roundStatus === 'wrong') {
                statusText = 'No point';
                statusTone = 'text-slate-400';
              }

              const teamMessages = isHost
                ? directMessages.filter((m) => m.targetTeamId === team.id)
                : [];
              const latestMsg = teamMessages[teamMessages.length - 1];
              const hasIncomingFromPlayer = latestMsg?.senderRole === 'player';
              const isComposing = isHost && openMessageTeamId === team.id;

              return (
                <motion.div
                  key={team.id}
                  layout
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className={`px-5 ${
                    compact ? 'py-3' : 'py-3.5'
                  } ${isSelf ? 'bg-amber-500/8' : 'hover:bg-white/[0.02]'}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex w-7 shrink-0 flex-col items-center">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            rank === 1
                              ? 'text-amber-400'
                              : rank === 2
                                ? 'text-slate-200'
                                : rank === 3
                                  ? 'text-orange-300'
                                  : 'text-slate-400'
                          }`}
                        >
                          #{rank}
                        </span>
                        {rankDiff > 0 && (
                          <span className="flex items-center text-[10px] font-mono text-emerald-400 tabular-nums">
                            <ArrowUp className="h-2.5 w-2.5" aria-hidden="true" />
                            {rankDiff}
                          </span>
                        )}
                        {rankDiff < 0 && (
                          <span className="flex items-center text-[10px] font-mono text-rose-400 tabular-nums">
                            <ArrowDown className="h-2.5 w-2.5" aria-hidden="true" />
                            {Math.abs(rankDiff)}
                          </span>
                        )}
                      </div>

                      <span
                        className={`h-3 w-3 shrink-0 rounded-sm ${palette.swatch}`}
                        aria-hidden="true"
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-white">
                            {team.name}
                          </span>
                          {isSelf && (
                            <span className="text-xs font-medium text-amber-300 shrink-0">
                              (You)
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                          <span className="tabular-nums">
                            {team.isSolo
                              ? team.members[0]?.connected
                                ? 'Online'
                                : 'Offline'
                              : `${connectedCount}/${team.members.length} online`}
                          </span>
                          {statusText && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className={`font-medium ${statusTone}`}>
                                {statusText}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {isHost && onAdjustScore && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onAdjustScore(team.id, -1)}
                            title="Subtract 1 point"
                            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onAdjustScore(team.id, 1)}
                            title="Add 1 point"
                            className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          {onSendDirectMessage && (
                            <button
                              type="button"
                              onClick={() => {
                                if (isComposing) {
                                  setOpenMessageTeamId(null);
                                  setDraftMessage('');
                                } else {
                                  setOpenMessageTeamId(team.id);
                                  setDraftMessage('');
                                }
                              }}
                              title={`View / send private DM with ${team.name}`}
                              className={`flex h-7 w-7 items-center justify-center rounded border transition-colors ${
                                hasIncomingFromPlayer
                                  ? 'border-sky-400/60 bg-sky-500/18 text-sky-300 hover:bg-sky-500/28'
                                  : isComposing || latestMsg
                                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                                    : 'border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
                              }`}
                            >
                              <MessageSquare className="h-3 w-3" />
                            </button>
                          )}
                          {onRemoveTeam && (
                            <button
                              type="button"
                              onClick={() => onRemoveTeam(team.id)}
                              title="Remove entry"
                              className="flex h-7 w-7 items-center justify-center rounded border border-white/10 text-slate-400 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}

                      <div className="text-right">
                        <div className="font-mono text-base font-bold text-white tabular-nums">
                          {team.score.toLocaleString()}
                        </div>
                        {team.lastDelta !== 0 && (
                          <div
                            className={`font-mono text-[11px] font-semibold tabular-nums ${
                              team.lastDelta > 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {team.lastDelta > 0 ? `+${team.lastDelta}` : team.lastDelta}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {isComposing && onSendDirectMessage && (
                    <div className="mt-2.5 space-y-2">
                      {teamMessages.length > 0 && (
                        <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-md border border-white/10 bg-[#0B101E] p-2.5">
                          <div className="flex items-center justify-between border-b border-white/8 pb-1 text-[11px] text-slate-400">
                            <span>Private DM Thread ({teamMessages.length})</span>
                            {onClearDirectMessages && (
                              <button
                                type="button"
                                onClick={() => onClearDirectMessages(team.id)}
                                className="font-medium text-slate-400 hover:text-white"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                          {teamMessages.map((m) => (
                            <div
                              key={m.id}
                              className={`flex items-start justify-between gap-2 text-xs ${
                                m.senderRole === 'player' ? 'text-sky-200' : 'text-amber-200'
                              }`}
                            >
                              <span className="break-words">
                                <span className="font-semibold">
                                  {m.senderRole === 'host' ? 'You: ' : `${m.senderName}: `}
                                </span>
                                {m.text}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500 shrink-0 tabular-nums">
                                {new Date(m.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const clean = draftMessage.trim();
                          if (!clean) return;
                          onSendDirectMessage(team.id, clean);
                          setDraftMessage('');
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={draftMessage}
                          onChange={(e) => setDraftMessage(e.target.value)}
                          maxLength={200}
                          placeholder={`Reply privately to ${team.name}...`}
                          className="flex-1 rounded-md border border-white/15 bg-[#0B101E] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={!draftMessage.trim()}
                          className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors shrink-0"
                        >
                          <Send className="h-3 w-3" aria-hidden="true" />
                          <span>Send</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Close DM thread"
                          onClick={() => {
                            setOpenMessageTeamId(null);
                            setDraftMessage('');
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  )}

                  {isHost && !isComposing && latestMsg && (
                    <div
                      className={`mt-2 flex items-center justify-between gap-2 rounded-md border px-3 py-1.5 text-xs ${
                        hasIncomingFromPlayer
                          ? 'border-sky-400/35 bg-sky-500/10'
                          : 'border-amber-400/20 bg-amber-500/8'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMessageTeamId(team.id);
                          setDraftMessage('');
                        }}
                        className={`truncate text-left hover:underline ${
                          hasIncomingFromPlayer ? 'text-sky-200 font-medium' : 'text-amber-200'
                        }`}
                      >
                        {latestMsg.senderRole === 'player'
                          ? `DM from ${latestMsg.senderName}: ${latestMsg.text}`
                          : `You (${teamMessages.length}): ${latestMsg.text}`}
                      </button>
                      {onClearDirectMessages && (
                        <button
                          type="button"
                          onClick={() => onClearDirectMessages(team.id)}
                          className="text-[11px] font-medium text-slate-400 hover:text-white shrink-0"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              );
            })
          )}
        </div>
      ) : (
        <div className="max-h-[420px] divide-y divide-white/8 overflow-y-auto">
          {history.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-slate-300">No points awarded yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Points awarded during rounds appear here automatically.
              </p>
            </div>
          ) : (
            [...history].reverse().map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {item.teamName}
                    </p>
                    <p className="text-xs text-slate-400">
                      Round {item.roundNumber} · {item.reason === 'manual' ? 'Manual adjustment' : 'Correct buzz'}
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                    item.delta > 0 ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {item.delta > 0 ? `+${item.delta}` : item.delta}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
};
