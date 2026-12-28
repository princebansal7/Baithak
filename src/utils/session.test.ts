import { describe, expect, it } from 'vitest';
import { expireIfIdle, IDLE_LIMIT_MS, LAST_USED_KEY, markUsed, SESSION_KEYS } from './session';

function fakeStorage(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => Array.from(m.keys())[i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

const teams = JSON.stringify([
  { id: 't1', name: 'Team 1', nextPlayer: 2, players: [{ id: 'a', name: 'Prince', score: 5 }, { id: 'b', name: 'Mona', score: -1 }] },
]);

function seeded(lastUsed: number) {
  const init: Record<string, string> = {
    [LAST_USED_KEY]: String(lastUsed),
    'imposter-roster-v1': '"names"',
    'imposter-settings-v1': '"settings"',
    'imposter-custom-pairs-v1': '"mine"',
    'stw-choices': '"choices"',
    'stb-players-v4': '"bottle"',
    'stw-pictionary-teams': teams,
  };
  for (const k of SESSION_KEYS) init[k] = '"session"';
  return fakeStorage(init);
}

describe('party session expiry', () => {
  const t0 = 1_700_000_000_000;

  it('keeps everything within 2 hours of the last use', () => {
    const s = seeded(t0);
    expect(expireIfIdle(s, t0 + IDLE_LIMIT_MS)).toBe(false);
    for (const k of SESSION_KEYS) expect(s.getItem(k)).toBe('"session"');
    expect(JSON.parse(s.getItem('stw-pictionary-teams')!)[0].players[0].score).toBe(5);
  });

  it('clears games and scores after 2 hours idle, and keeps setup', () => {
    const s = seeded(t0);
    expect(expireIfIdle(s, t0 + IDLE_LIMIT_MS + 1)).toBe(true);
    for (const k of SESSION_KEYS) expect(s.getItem(k)).toBeNull();
    for (const k of ['imposter-roster-v1', 'imposter-settings-v1', 'imposter-custom-pairs-v1', 'stw-choices', 'stb-players-v4']) {
      expect(s.getItem(k)).not.toBeNull();
    }
    const [team] = JSON.parse(s.getItem('stw-pictionary-teams')!);
    expect(team.nextPlayer).toBe(0);
    expect(team.players.map((p: { name: string; score: number }) => [p.name, p.score])).toEqual([['Prince', 0], ['Mona', 0]]);
  });

  it('does nothing on a first visit, and use pushes the limit back', () => {
    const s = fakeStorage({ 'imposter-game-v1': '"g"' });
    expect(expireIfIdle(s, t0)).toBe(false);
    markUsed(s, t0);
    markUsed(s, t0 + IDLE_LIMIT_MS);
    expect(expireIfIdle(s, t0 + IDLE_LIMIT_MS + 60_000)).toBe(false);
    expect(s.getItem('imposter-game-v1')).toBe('"g"');
  });

  it('drops damaged Pictionary teams instead of failing', () => {
    const s = fakeStorage({ [LAST_USED_KEY]: String(t0), 'stw-pictionary-teams': '{oops' });
    expect(expireIfIdle(s, t0 + IDLE_LIMIT_MS + 1)).toBe(true);
    expect(s.getItem('stw-pictionary-teams')).toBeNull();
  });
});
