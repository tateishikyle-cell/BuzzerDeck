import React, { useState } from 'react';
import { Monitor, Play, Zap } from 'lucide-react';
import { HERO_BUZZER_IMAGE } from '../lib/constants.ts';
import type { ClientRole } from '../types/trivia.ts';

export interface CreateRoomPayload {
  title: string;
  timerDurationSec: number;
}

interface HomeViewProps {
  onCreateRoom: (payload: CreateRoomPayload) => Promise<void>;
  onJoinRoom: (roomCode: string, role: ClientRole, nickname?: string) => Promise<void>;
  creatingRoom: boolean;
  joinError: string | null;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onCreateRoom,
  onJoinRoom,
  creatingRoom,
  joinError,
}) => {
  const [roomInput, setRoomInput] = useState('');
  const [nickname, setNickname] = useState(() => {
    return sessionStorage.getItem('buzzdeck_player_name') || '';
  });
  const [localError, setLocalError] = useState<string | null>(null);
  const [joinRole, setJoinRole] = useState<'player' | 'stage'>('player');
  const [joining, setJoining] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const [hostTitle, setHostTitle] = useState('Live Buzzer Room');
  const [timerDurationSec, setTimerDurationSec] = useState(0);

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const cleaned = roomInput.trim().toUpperCase();
    const cleanNick = nickname.trim();
    if (!cleaned) return;
    if (joinRole === 'player' && !cleanNick) {
      setLocalError('Please enter your nickname to join.');
      return;
    }
    if (joinRole === 'player') {
      sessionStorage.setItem('buzzdeck_player_name', cleanNick);
    }
    setJoining(true);
    try {
      await onJoinRoom(cleaned, joinRole, joinRole === 'player' ? cleanNick : undefined);
    } finally {
      setJoining(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCreateRoom({
      title: hostTitle.trim() || 'Live Buzzer Room',
      timerDurationSec,
    });
  };

  return (
    <main className="mx-auto max-w-[1400px] px-6 pb-20 pt-10">
      <section className="grid items-stretch gap-10 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-8 lg:col-span-6">
          <div>
            <p className="text-xs font-medium tracking-wide text-amber-400">
              Simple Live Buzzer · Real-Time Leaderboard
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl">
              Simple live buzzers with instant scoreboards
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Open a room, set an optional time limit, and let players or teams buzz in. If they get it right, give them the point—if not, no point.
            </p>
          </div>

          <div
            id="join-section"
            className="rounded-xl border border-white/12 bg-[#12192B] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-white">
                  Join a Room
                </h2>
                <p className="text-xs text-slate-400">
                  {joinRole === 'player'
                    ? 'Enter the room code and your nickname'
                    : 'Enter the 6-character code from the host'}
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-[#0B101E] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setJoinRole('player');
                    setLocalError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    joinRole === 'player'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Player Buzzer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setJoinRole('stage');
                    setLocalError(null);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    joinRole === 'stage'
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Big Screen
                </button>
              </div>
            </div>

            <form onSubmit={handleJoinSubmit} className="mt-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="join-room-code" className="sr-only">
                    Room Code
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                    maxLength={8}
                    placeholder="Room code (e.g. BZ7K4M)"
                    className="w-full rounded-lg border border-white/15 bg-[#0B101E] px-4 py-3 font-mono text-sm font-semibold uppercase tracking-widest text-white placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {joinRole === 'player' && (
                  <div className="flex-1">
                    <label htmlFor="join-nickname" className="sr-only">
                      Your Nickname
                    </label>
                    <input
                      id="join-nickname"
                      type="text"
                      required
                      value={nickname}
                      onChange={(e) => {
                        setNickname(e.target.value);
                        if (localError) setLocalError(null);
                      }}
                      maxLength={24}
                      placeholder="Your nickname (required)"
                      className="w-full rounded-lg border border-white/15 bg-[#0B101E] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    joining ||
                    roomInput.trim().length < 4 ||
                    (joinRole === 'player' && !nickname.trim())
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                >
                  {joinRole === 'stage' ? (
                    <Monitor className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{joining ? 'Connecting...' : joinRole === 'stage' ? 'Open Big Screen' : 'Join Buzzer'}</span>
                </button>
              </div>
            </form>

            {(localError || joinError) && (
              <p role="alert" className="mt-2.5 text-xs font-medium text-rose-400">
                {localError || joinError}
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-full min-h-[300px] overflow-hidden rounded-xl border border-white/12 bg-[#12192B]">
            {!heroImgFailed ? (
              <img
                src={HERO_BUZZER_IMAGE}
                alt="Broadcast studio desk with brushed brass mechanical game buzzer"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="h-full w-full object-cover lg:h-full"
              />
            ) : (
              <div className="flex h-full min-h-[320px] flex-col items-center justify-center bg-gradient-to-br from-[#162038] to-[#0B101E] p-8 text-center">
                <Zap className="h-10 w-10 text-amber-400" aria-hidden="true" />
                <p className="mt-3 font-display text-xl font-semibold text-white">
                  Live Team Buzzer
                </p>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B101E]/90 via-[#0B101E]/25 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6">
              <p className="text-xs font-medium text-amber-300">
                1 Point Per Right Answer · Optional Time Limit
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-white">
                Host decides right or wrong in one tap—live standings update across every screen.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Simple Host Room Launcher */}
      <section
        id="host-setup-section"
        className="mt-12 rounded-xl border border-white/12 bg-[#12192B] p-6 sm:p-8"
      >
        <div className="border-b border-white/10 pb-4">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">
            Create a Buzzer Room
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Name your room and pick a time limit (or leave it unlimited).
          </p>
        </div>

        <form onSubmit={handleCreateSubmit} className="mt-6 grid gap-5 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="host-room-title" className="block text-xs font-medium text-slate-300">
              Room Name
            </label>
            <input
              id="host-room-title"
              type="text"
              value={hostTitle}
              onChange={(e) => setHostTitle(e.target.value)}
              maxLength={60}
              placeholder="Live Buzzer Room"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B101E] px-4 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="timer-sec" className="block text-xs font-medium text-slate-300">
              Time Limit
            </label>
            <select
              id="timer-sec"
              value={timerDurationSec}
              onChange={(e) => setTimerDurationSec(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B101E] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            >
              <option value={0}>No time limit</option>
              <option value={10}>10 seconds</option>
              <option value={15}>15 seconds</option>
              <option value={20}>20 seconds</option>
              <option value={30}>30 seconds</option>
              <option value={45}>45 seconds</option>
              <option value={60}>60 seconds</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              disabled={creatingRoom}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              <span>{creatingRoom ? 'Creating Room...' : 'Create Room'}</span>
            </button>
          </div>
        </form>
      </section>
    </main>
  );
};
