import type { TeamColorKey } from '../types/trivia.ts';

export interface TeamPalette {
  key: TeamColorKey;
  label: string;
  swatch: string;
  text: string;
  surface: string;
  border: string;
}

export const TEAM_PALETTES: Record<TeamColorKey, TeamPalette> = {
  amber: {
    key: 'amber',
    label: 'Gold',
    swatch: 'bg-amber-400',
    text: 'text-amber-300',
    surface: 'bg-amber-500/12',
    border: 'border-amber-400/35',
  },
  sky: {
    key: 'sky',
    label: 'Cobalt',
    swatch: 'bg-sky-400',
    text: 'text-sky-300',
    surface: 'bg-sky-500/12',
    border: 'border-sky-400/35',
  },
  emerald: {
    key: 'emerald',
    label: 'Emerald',
    swatch: 'bg-emerald-400',
    text: 'text-emerald-300',
    surface: 'bg-emerald-500/12',
    border: 'border-emerald-400/35',
  },
  rose: {
    key: 'rose',
    label: 'Crimson',
    swatch: 'bg-rose-400',
    text: 'text-rose-300',
    surface: 'bg-rose-500/12',
    border: 'border-rose-400/35',
  },
  indigo: {
    key: 'indigo',
    label: 'Indigo',
    swatch: 'bg-indigo-400',
    text: 'text-indigo-300',
    surface: 'bg-indigo-500/12',
    border: 'border-indigo-400/35',
  },
  orange: {
    key: 'orange',
    label: 'Copper',
    swatch: 'bg-orange-400',
    text: 'text-orange-300',
    surface: 'bg-orange-500/12',
    border: 'border-orange-400/35',
  },
};

export const TEAM_COLOR_LIST: TeamPalette[] = Object.values(TEAM_PALETTES);

export function getTeamPalette(color: TeamColorKey): TeamPalette {
  return TEAM_PALETTES[color] ?? TEAM_PALETTES.amber;
}
