/** Bouton retour d'Android : ce qu'il fait selon l'écran (logique pure, testée). */
import type { Phase } from '../sim/types.ts';

export type ActionRetour = 'quitter' | 'pause' | 'reprendre' | 'grille' | 'menu' | 'rien';

export interface EtatRetour {
  /** Phase de la course (title : écran titre ou grille de départ, avec la démo derrière). */
  phase: Phase;
  /** Écran affiché par-dessus la piste (sTitle, sSelect, sPause, sResult), ou null pendant la course. */
  ecran: string | null;
}

/**
 * Comme Échap : en course (ou au départ), le retour met en pause et la pause reprend ; sur la
 * grille de départ, il revient au titre. Aux résultats, il ramène au menu ; au titre, il quitte
 * l'appli. Entre l'arrivée et les résultats, il attend.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.phase === 'race' || e.phase === 'countdown') return 'pause';
  if (e.phase === 'pause') return 'reprendre';
  if (e.ecran === 'sSelect') return 'grille';
  if (e.ecran === 'sResult') return 'menu';
  if (e.ecran === 'sTitle') return 'quitter';
  return 'rien';
}
