export type BuzzerStatus = 'LOCKED' | 'ARMED' | 'GAME_OVER';

export type ClientRole = 'host' | 'player' | 'stage';

export type TeamColorKey =
  | 'amber'
  | 'sky'
  | 'emerald'
  | 'rose'
  | 'indigo'
  | 'orange';

export interface TeamMember {
  clientId: string;
  name: string;
  connected: boolean;
}

export interface RoomPlayer {
  clientId: string;
  name: string;
  teamId: string | null;
  teamName: string | null;
  teamColor: TeamColorKey | null;
  buzzerMuted: boolean;
}

export interface BannedPlayer {
  clientId: string;
  name: string;
}

export interface DirectMessage {
  id: string;
  targetTeamId: string;
  targetName: string;
  senderRole: 'host' | 'player';
  senderName: string;
  text: string;
  timestamp: number;
}

export interface TeamState {
  id: string;
  name: string;
  color: TeamColorKey;
  score: number;
  previousRank: number;
  lastDelta: number;
  members: TeamMember[];
  roundStatus: 'idle' | 'correct' | 'wrong' | null;
  isSolo?: boolean;
}

export interface BuzzEntry {
  teamId: string;
  teamName: string;
  playerName: string;
  teamColor: TeamColorKey;
  elapsedMs: number;
  status: 'waiting' | 'answering' | 'wrong' | 'correct';
  isSolo?: boolean;
}

export interface ScoreLogItem {
  id: string;
  roundNumber: number;
  teamId: string;
  teamName: string;
  delta: number;
  reason: 'correct' | 'manual';
  timestamp: number;
}

export interface RoomSnapshot {
  roomCode: string;
  title: string;
  hostConnected: boolean;
  status: BuzzerStatus;
  roundNumber: number;
  armedAt: number;
  timerDurationSec: number;
  timerEndsAt: number | null;
  playerCount: number;
  players: RoomPlayer[];
  bannedPlayers: BannedPlayer[];
  directMessages: DirectMessage[];
  teams: TeamState[];
  buzzQueue: BuzzEntry[];
  history: ScoreLogItem[];
  yourClientId: string;
  yourTeamId: string | null;
  yourRole: ClientRole;
  yourBuzzerMuted: boolean;
}

export type ClientToServerMessage =
  | {
      type: 'join_room';
      roomCode: string;
      role: ClientRole;
      clientId: string;
      hostToken?: string;
      playerName?: string;
    }
  | {
      type: 'player:join_solo';
      playerName: string;
    }
  | {
      type: 'team:create';
      teamName: string;
      color: TeamColorKey;
      playerName: string;
    }
  | {
      type: 'team:join';
      teamId: string;
      playerName: string;
    }
  | {
      type: 'player:buzz';
    }
  | {
      type: 'player:send_host_dm';
      text: string;
    }
  | {
      type: 'host:arm_buzzers';
    }
  | {
      type: 'host:lock_buzzers';
    }
  | {
      type: 'host:clear_buzzers';
    }
  | {
      type: 'host:judge_buzz';
      teamId: string;
      correct: boolean;
    }
  | {
      type: 'host:set_timer';
      timerDurationSec: number;
    }
  | {
      type: 'host:adjust_score';
      teamId: string;
      delta: number;
    }
  | {
      type: 'host:remove_team';
      teamId: string;
    }
  | {
      type: 'host:toggle_player_mute';
      clientId: string;
      muted: boolean;
    }
  | {
      type: 'host:ban_player';
      clientId: string;
    }
  | {
      type: 'host:unban_player';
      clientId: string;
    }
  | {
      type: 'host:send_direct_message';
      targetTeamId: string;
      text: string;
    }
  | {
      type: 'host:clear_direct_messages';
      targetTeamId?: string;
    }
  | {
      type: 'host:end_game';
    }
  | {
      type: 'host:reset_game';
    };

export type ServerToClientMessage =
  | {
      type: 'room:state';
      snapshot: RoomSnapshot;
    }
  | {
      type: 'room:buzz_event';
      entry: BuzzEntry;
    }
  | {
      type: 'room:direct_message';
      entry: DirectMessage;
    }
  | {
      type: 'room:banned';
      message: string;
    }
  | {
      type: 'room:error';
      message: string;
    };
