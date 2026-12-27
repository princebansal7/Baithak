import { Mode, TieRule } from './engine/types';

export const MODES: { id: Mode; name: string; short: string; detail: string }[] = [
  {
    id: 'classic', name: 'Classic', short: 'Nobody knows who the imposters are',
    detail: "Everyone gets a word. Imposters get a related one and aren't told, so they may not realise until they hear the clues.",
  },
  {
    id: 'informed', name: 'Informed Imposters', short: 'Imposters know they are imposters',
    detail: 'Imposters see "You are an IMPOSTER" with their word. The crew just sees the word.',
  },
  {
    id: 'roles', name: 'Role Reveal', short: 'Everyone knows their own role',
    detail: 'Each player sees "Crew" or "Imposter" with their word. Nobody sees anyone else\'s role.',
  },
  {
    id: 'mystery', name: 'Mystery', short: 'Word only, no category, harder pairs',
    detail: 'No roles and no category. Pairs lean medium and hard, so the words are close.',
  },
  {
    id: 'blank', name: 'No Word', short: 'Imposters get no word at all',
    detail: 'The crew shares a word. Imposters know they are imposters and must work out the word from the clues.',
  },
];

export const TIE_RULES: { id: TieRule; name: string; detail: string }[] = [
  { id: 'revote', name: 'Revote', detail: 'Vote again between the tied players' },
  { id: 'discuss', name: 'Talk more', detail: 'Another clue round, then vote again' },
  { id: 'none', name: 'Nobody out', detail: 'No one is eliminated this time' },
  { id: 'host', name: 'Host decides', detail: 'The host picks from the tied players' },
];

export const modeName = (m: Mode) => MODES.find((x) => x.id === m)?.name ?? m;
