import type { StorageLike } from '../core/save';
import { guessLowEnd, loadSettings, resolveProfile, saveSettings, type RenderProfile, type Settings } from '../core/settings';

/** Réglages d'affichage vivants : lit l'appareil, applique le profil et suit les changements du système. */
export class Display {
  settings: Settings;
  profile: RenderProfile;
  private readonly media: MediaQueryList | null;

  constructor(
    private readonly store: StorageLike,
    private readonly apply: (p: RenderProfile) => void,
  ) {
    this.settings = loadSettings(store);
    this.media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.profile = this.compute();
    this.commit();
    // Le réglage du système peut changer pendant la partie : on suit en mode automatique.
    this.media?.addEventListener?.('change', () => this.refresh());
  }

  private compute(): RenderProfile {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return resolveProfile(this.settings, {
      prefersReducedMotion: this.media?.matches ?? false,
      lowEnd: guessLowEnd(nav.hardwareConcurrency, nav.deviceMemory),
    });
  }

  private commit(): void {
    document.documentElement.classList.toggle('calm', this.profile.calm);
    this.apply(this.profile);
  }

  refresh(): void {
    this.profile = this.compute();
    this.commit();
  }

  /** Change les réglages, les applique et les mémorise ; renvoie false si le stockage refuse. */
  update(s: Settings): boolean {
    this.settings = { ...s };
    this.refresh();
    return saveSettings(this.store, this.settings);
  }

  /** Phrase lisible de l'état effectif, annoncée aux lecteurs d'écran. */
  describe(): string {
    const q = this.profile.rich ? 'haute' : 'économie';
    return `En ce moment : qualité ${q}, mouvements ${this.profile.calm ? 'réduits' : 'complets'}.`;
  }
}
