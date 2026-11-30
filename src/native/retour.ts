/** Bouton retour d'Android : ce qu'il fait selon l'écran (logique pure, testée). */
export type ActionRetour = 'quitter' | 'fermer' | 'pause';

export interface EtatRetour {
  /** Une partie est en cours (sinon : écran titre). */
  enJeu: boolean;
  /** Nom de la fenêtre ouverte ('' si aucune) : 'title', 'pause', 'port', 'settings'… */
  fenetre: string;
}

/**
 * Écran titre : l'appli se ferme. Toute autre fenêtre se referme comme avec son propre bouton
 * (port : reprendre la mer, réglages : retour à l'écran d'origine, histoire : continuer).
 * En mer, sans fenêtre : la pause.
 */
export function actionRetour(e: EtatRetour): ActionRetour {
  if (e.fenetre === 'title') return 'quitter';
  if (e.fenetre) return 'fermer';
  return e.enJeu ? 'pause' : 'quitter';
}
