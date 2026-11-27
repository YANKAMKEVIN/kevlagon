/** Illustrations peintes (générées puis optimisées en WebP dans public/art). */
export type ArtId = 'titre' | 'titre_portrait' | 'port' | 'phare' | 'fin' | 'opaline';

export const ART_IDS: readonly ArtId[] = ['titre', 'titre_portrait', 'port', 'phare', 'fin', 'opaline'];

export const artUrl = (id: ArtId): string => `${import.meta.env.BASE_URL}art/${id}.webp`;

/** Bandeau illustré en tête de panneau ; disparaît proprement si l'image manque. */
export function banner(id: ArtId, cls = 'banner'): HTMLImageElement {
  const img = document.createElement('img');
  img.className = cls;
  img.alt = '';
  img.decoding = 'async';
  img.src = artUrl(id);
  img.addEventListener('error', () => img.remove());
  return img;
}

/** Fond d'écran plein cadre (titre, histoire, fin), avec voile pour la lisibilité. */
export function backdrop(node: HTMLElement, landscape: ArtId, portrait: ArtId = landscape): void {
  const pick = (): void => {
    const id = window.matchMedia('(orientation: portrait)').matches ? portrait : landscape;
    // URL absolue : une url() relative dans une variable CSS se résoudrait depuis la feuille de style.
    node.style.setProperty('--art', `url("${new URL(artUrl(id), document.baseURI).href}")`);
  };
  pick();
  node.classList.add('art-bg');
}

/** Précharge les illustrations pendant que le joueur lit l'écran titre. */
export function preloadArt(): void {
  for (const id of ART_IDS) {
    const i = new Image();
    i.src = artUrl(id);
  }
}
