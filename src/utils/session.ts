/**
 * Party sessions. After 2 hours with nobody using the site, game progress and scores are
 * cleared so the next group on this device starts fresh. Setup is kept: player names,
 * settings, wheel choices and your own word pairs.
 *
 * Nothing runs while the site is closed, so the clearing happens the next time it's opened
 * (or when its tab comes back into view).
 */
export const IDLE_LIMIT_MS = 2 * 60 * 60 * 1000;
export const LAST_USED_KEY = 'party-last-used';

/** Removed when a session expires. */
export const SESSION_KEYS = [
  'imposter-game-v1', // game in progress (who the imposters are, the words)
  'imposter-scores-v1', // leaderboard
  'imposter-recent-v1', // recently played pairs
  'stw-history', // wheel spin history
  'stw-pictionary-turn', // whose turn it is
];

/** Pictionary keeps teams and names together with scores, so only the scores are reset. */
const PICTIONARY_TEAMS = 'stw-pictionary-teams';

function resetPictionaryScores(storage: Storage): void {
  const raw = storage.getItem(PICTIONARY_TEAMS);
  if (!raw) return;
  try {
    const teams = JSON.parse(raw);
    if (!Array.isArray(teams)) return;
    const reset = teams.map((t) => ({
      ...t,
      nextPlayer: 0,
      players: Array.isArray(t?.players) ? t.players.map((p: object) => ({ ...p, score: 0 })) : t?.players,
    }));
    storage.setItem(PICTIONARY_TEAMS, JSON.stringify(reset));
  } catch {
    storage.removeItem(PICTIONARY_TEAMS);
  }
}

/** Clears the session if it's been idle too long. Returns true if it cleared anything. */
export function expireIfIdle(storage: Storage, now: number): boolean {
  const last = Number(storage.getItem(LAST_USED_KEY));
  if (!(last > 0 && now - last > IDLE_LIMIT_MS)) return false;
  for (const k of SESSION_KEYS) storage.removeItem(k);
  resetPictionaryScores(storage);
  return true;
}

export function markUsed(storage: Storage, now: number): void {
  storage.setItem(LAST_USED_KEY, String(now));
}

/**
 * Call once before the app renders. Expires an idle session on load, then keeps track of use
 * (taps and key presses, written at most once a minute). If the tab sits idle past the limit
 * while open, it's cleared and reloaded when it comes back into view or on the next minute check.
 */
export function startSessionClock(): void {
  let storage: Storage;
  try {
    storage = window.localStorage;
    expireIfIdle(storage, Date.now());
    markUsed(storage, Date.now());
  } catch {
    return; // storage blocked: nothing is saved, so there's nothing to clear
  }

  let lastMark = Date.now();
  const used = () => {
    const now = Date.now();
    if (now - lastMark < 60_000) return;
    lastMark = now;
    try {
      markUsed(storage, now);
    } catch {
      /* storage full: skip */
    }
  };
  const check = () => {
    try {
      if (expireIfIdle(storage, Date.now())) window.location.reload();
    } catch {
      /* ignore */
    }
  };

  window.addEventListener('pointerdown', used, { capture: true, passive: true });
  window.addEventListener('keydown', used, { capture: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
  window.setInterval(check, 60_000);
}
