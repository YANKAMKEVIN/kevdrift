/**
 * Ce que dit l'écran des résultats : un titre qui change d'une victoire à l'autre, une phrase qui
 * nomme la course du joueur (ou ce qui lui a manqué), puis ce qui l'attend ensuite. Pur : aucun DOM.
 */
import { LAPS, TRACKS } from '../sim/config.ts';
import { fmt } from '../sim/util.ts';

/** Titres d'une victoire : ils varient d'une course à l'autre. */
export const WIN_TITLES = [
  'VICTOIRE ÉCLATANTE',
  'INTOUCHABLE',
  'ROI DU BITUME',
  'PLEINS PHARES',
  'LÉGENDE DU NÉON',
  'PERSONNE NE SUIT',
  'TURBO TRIOMPHANT',
  'DRIFT DE MAÎTRE',
] as const;
export const PODIUM_TITLE = 'SUR LE PODIUM';
export const FAIL_TITLE = 'LA REVANCHE T’ATTEND';
/** Places qui comptent comme une réussite (podium). */
export const PODIUM = 3;

/** Une course terminée, telle que l'écran des résultats la raconte. */
export interface RaceSummary {
  rank: number;
  /** Temps total (s). */
  total: number;
  /** Temps de chaque tour (s). */
  laps: readonly number[];
  track: number;
  /** Nouveau record de course, nouveau meilleur tour sur ce circuit. */
  record: { race: boolean; lap: boolean };
  /** Record de course sur ce circuit après cette course (s), ou null. */
  bestRace: number | null;
}

export const isWin = (s: RaceSummary): boolean => s.rank === 1;
export const isFail = (s: RaceSummary): boolean => s.rank > PODIUM;

/** « 1er », « 2e »… */
export const placeLabel = (rank: number): string => rank + (rank === 1 ? 'er' : 'e');

const plural = (n: number, one: string, many: string): string => `${n} ${n > 1 ? many : one}`;
/** Écart en secondes, à la française : « 1,52 s ». */
const gap = (s: number): string => `${s.toFixed(2).replace('.', ',')} s`;

/** Titre de l'écran : varié pour une victoire (tiré du temps, donc stable pour une même course). */
export function resultTitle(s: RaceSummary): string {
  if (isWin(s)) return WIN_TITLES[Math.abs(Math.round(s.total * 100)) % WIN_TITLES.length];
  return isFail(s) ? FAIL_TITLE : PODIUM_TITLE;
}

/** Le tour le plus rapide : numéro (à partir de 1) et temps. */
function fastestLap(laps: readonly number[]): { n: number; t: number } {
  let n = 0;
  for (let i = 1; i < laps.length; i++) if (laps[i] < laps[n]) n = i;
  return { n: n + 1, t: laps[n] ?? Infinity };
}

/** Une phrase qui nomme la performance ; pour un échec, elle dit pourquoi et comment faire mieux. */
export function performanceLine(s: RaceSummary): string {
  const best = fastestLap(s.laps);
  if (isFail(s)) {
    return `Hors du podium : il faut finir dans les ${PODIUM} premiers. Drifte plus longtemps dans les virages pour un turbo or.`;
  }
  if (isWin(s)) return `En tête après ${LAPS} tours en ${fmt(s.total)}, ton tour le plus rapide au ${placeLabel(best.n)} passage (${fmt(best.t)}).`;
  return `${placeLabel(s.rank)} en ${fmt(s.total)} : ${plural(s.rank - 1, 'place', 'places')} de la victoire.`;
}

/** Ce qui attend le joueur, affiché en dernier : circuit suivant après une victoire, sinon l'objectif. */
export function nextReward(s: RaceSummary): string {
  if (isWin(s)) {
    const next = (s.track + 1) % TRACKS.length;
    if (next === 0) return `Tous les circuits sont à toi : reviens battre ton record sur ${TRACKS[s.track].name}.`;
    return `Prochain circuit : ${TRACKS[next].name} (${TRACKS[next].sub.split('·').pop()?.trim() ?? ''}).`;
  }
  const behind = s.bestRace !== null && !s.record.race && s.total > s.bestRace ? ` Ton record est à ${gap(s.total - s.bestRace)}.` : '';
  if (isFail(s)) return `Encore ${plural(s.rank - PODIUM, 'place', 'places')} pour le podium.${behind}`;
  return `Encore ${plural(s.rank - 1, 'place', 'places')} pour la victoire.${behind}`;
}
