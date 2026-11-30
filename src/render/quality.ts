/**
 * Qualité automatique (appli Android) : si les images arrivent trop lentement, la toile baisse de
 * résolution (1,5 → 1 → 0,75 → 0,5) ; dès 0,75, la route est dessinée moins loin et les effets
 * plein écran (trames, halo du boost) disparaissent. La course elle-même ne
 * change pas, seule la finesse du dessin. Dans le navigateur, elle reste coupée.
 */
export const quality = { auto: false, sum: 0, n: 0 };

/** Image moyenne au-delà de laquelle la qualité baisse (≈ 36 images/s). */
export const SLOW_MS = 28;
/** Paliers de résolution, du plus fin au plus léger. */
export const CAPS = [1.5, 1, 0.75, 0.5] as const;
/** Paliers légers (0,75 et moins) : moins de segments de route dessinés. */
export const LITE_DRAW = 120;

/** Plafond suivant, d'après la durée moyenne d'une image (le même s'il n'y a rien à baisser). */
export function nextCap(avgMs: number, cap: number): number {
  if (avgMs <= SLOW_MS) return cap;
  const lower = CAPS.find((c) => c < cap - 1e-9);
  return lower ?? cap;
}

/** Compte une image ; toutes les ~2 s, rend le nouveau plafond s'il baisse, sinon null. */
export function trackFrame(ms: number, cap: number): number | null {
  if (!quality.auto || ms <= 0 || ms > 1000) return null;
  quality.sum += ms;
  quality.n++;
  if (quality.sum < 2000 && quality.n < 120) return null;
  const next = nextCap(quality.sum / quality.n, cap);
  quality.sum = 0;
  quality.n = 0;
  return next < cap ? next : null;
}

/** Palier léger atteint (0,75 ou moins) : route moins loin, pas d'effets plein écran. */
export const lite = (cap: number): boolean => cap <= 0.75;
