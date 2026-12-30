// Glisser un pion hors carte (réserves, calendrier, panneau de l'IA) jusque sur la carte.
import { reactive } from 'vue'

/** État partagé : hex surligné sous le pointeur, pion en cours de déploiement, aperçu de carte. */
export const glisse = reactive({ hl: null, depl: null, apercu: null })

/**
 * Démarre le déploiement d'un pion depuis une image (data-id) hors de la carte.
 * Le dépôt est traité par MapBoard (qui connaît la caméra et la grille).
 */
export function debutDeploiement(e, id, src) {
  e.preventDefault()
  glisse.depl = { id, src, x: e.clientX, y: e.clientY }
}
