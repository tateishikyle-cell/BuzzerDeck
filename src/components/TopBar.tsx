import React from 'react';

interface TopBarProps {
  inRoom: boolean;
  onNavigateHome: () => void;
  onJumpToSection: (sectionId: string) => void;
  onQuickHost: () => void;
  onLeaveRoom: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  inRoom,
  onNavigateHome,
  onJumpToSection,
  onQuickHost,
  onLeaveRoom,
}) => {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B101E]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-6 py-4">
        <button
          type="button"
          onClick={onNavigateHome}
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400"
        >
          BuzzDeck
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
        >
          {inRoom ? (
            <>
              <button
                type="button"
                onClick={() => onJumpToSection('stage-area')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Buzzer Stage
              </button>
              <button
                type="button"
                onClick={() => onJumpToSection('leaderboard-area')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Leaderboard
              </button>
              <button
                type="button"
                onClick={() => onJumpToSection('room-controls')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Room Links
              </button>
              <button
                type="button"
                onClick={onNavigateHome}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Lobby Home
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onJumpToSection('join-section')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Join Room
              </button>
              <button
                type="button"
                onClick={() => onJumpToSection('host-setup-section')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Create Room
              </button>
              <button
                type="button"
                onClick={() => onJumpToSection('timer-sec')}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Time Limit
              </button>
              <button
                type="button"
                onClick={onQuickHost}
                className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                Instant Host
              </button>
            </>
          )}
        </nav>

        <div className="shrink-0">
          {inRoom ? (
            <button
              type="button"
              onClick={onLeaveRoom}
              className="rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
            >
              Leave Room
            </button>
          ) : (
            <button
              type="button"
              onClick={onQuickHost}
              className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              New Buzzer Room
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
