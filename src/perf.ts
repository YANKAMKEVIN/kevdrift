/**
 * Mesure du travail par image (simulation + rendu + tableau de bord), en millisecondes.
 * Plus fiable que le nombre d'images par seconde, qui dépend du navigateur et de la charge de la
 * machine (onglet en arrière-plan, CI partagée) : c'est ce que le jeu coûte vraiment à chaque image.
 * Anneau de taille fixe : aucune allocation pendant la course.
 */
export class FrameStats {
  private readonly ring: Float64Array;
  private readonly sorted: Float64Array;
  private n = 0;
  private i = 0;

  constructor(size = 240) {
    this.ring = new Float64Array(size);
    this.sorted = new Float64Array(size);
  }

  add(ms: number): void {
    this.ring[this.i] = ms;
    this.i = (this.i + 1) % this.ring.length;
    if (this.n < this.ring.length) this.n++;
  }

  get count(): number {
    return this.n;
  }

  reset(): void {
    this.n = 0;
    this.i = 0;
  }

  /** Quantile q (0 à 1) des dernières images mesurées ; 0 sans mesure. Appelé à la demande (tests). */
  quantile(q: number): number {
    if (!this.n) return 0;
    const s = this.sorted.subarray(0, this.n);
    s.set(this.ring.subarray(0, this.n));
    s.sort();
    return s[Math.min(this.n - 1, Math.max(0, Math.ceil(q * this.n) - 1))];
  }
}
