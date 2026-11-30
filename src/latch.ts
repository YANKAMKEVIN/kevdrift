/**
 * Appuis brefs jamais perdus. La simulation lit les commandes à chaque pas fixe ; un toucher
 * ou une touche relâché avant le pas suivant (téléphone lent, tâche longue, rafale d'événements)
 * passerait inaperçu. Une commande relâchée sans avoir été vue par au moins un pas reste donc
 * enfoncée jusqu'à la fin du pas suivant. Pur : aucun DOM, aucune allocation après la création.
 */
import type { Input } from './sim/types.ts';

export const INPUT_KEYS: readonly (keyof Input)[] = ['up', 'down', 'left', 'right', 'drift'];

export class InputLatch {
  /** Numéro du pas au moment de l'appui. */
  private readonly downAt: Record<keyof Input, number> = { up: -1, down: -1, left: -1, right: -1, drift: -1 };
  /** Relâchée trop tôt : sera relâchée après le prochain pas. */
  private readonly pending: Record<keyof Input, boolean> = { up: false, down: false, left: false, right: false, drift: false };
  private step = 0;
  private readonly input: Input;

  constructor(input: Input) {
    this.input = input;
  }

  press(k: keyof Input): void {
    this.input[k] = true;
    this.pending[k] = false;
    this.downAt[k] = this.step;
  }

  release(k: keyof Input): void {
    if (!this.input[k]) return;
    if (this.downAt[k] === this.step) this.pending[k] = true;
    else this.input[k] = false;
  }

  /** À appeler après chaque pas de simulation. */
  afterStep(): void {
    this.step++;
    for (let i = 0; i < INPUT_KEYS.length; i++) {
      const k = INPUT_KEYS[i];
      if (this.pending[k]) {
        this.pending[k] = false;
        this.input[k] = false;
      }
    }
  }

  /** Tout relâcher tout de suite (onglet caché, perte de focus, pause). */
  clear(): void {
    for (let i = 0; i < INPUT_KEYS.length; i++) {
      const k = INPUT_KEYS[i];
      this.pending[k] = false;
      this.input[k] = false;
    }
  }
}
