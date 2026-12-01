import { contextAction } from './game';
import type { GameState } from './state';
import type { World } from './world';

/**
 * Premier geste guidé, une règle à la fois : d'abord glisser sur la mer pour quitter le quai,
 * puis toucher « Pêcher ». Le guidage s'arrête pour de bon à la première ligne jetée
 * (`guided`, gardé dans la sauvegarde).
 */
export type GuideStep = 'naviguer' | 'pecher' | null;

export function guideStep(s: GameState, w: World): GuideStep {
  if (s.guided || s.ended || s.mode !== 'sail') return null;
  const act = contextAction(s, w);
  if (act === 'port') return 'naviguer';
  if (act === 'fish') return 'pecher';
  // Sur une bouteille, le bouton dit déjà « Ramasser » : la main se tait.
  return null;
}

/** Consigne courte, au doigt ou au clavier (souris comprise). */
export const GUIDE_TIP: Record<Exclude<GuideStep, null>, { doigt: string; clavier: string }> = {
  naviguer: {
    doigt: 'Glisse sur la mer pour quitter le quai',
    clavier: 'Flèches, ou clic maintenu sur la mer, pour quitter le quai',
  },
  pecher: {
    doigt: 'Touche «\u00a0Pêcher\u00a0» pour jeter ta ligne',
    clavier: 'Espace ou «\u00a0Pêcher\u00a0» pour jeter ta ligne',
  },
};

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64 ; le bout du doigt est en (29, 7). */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
