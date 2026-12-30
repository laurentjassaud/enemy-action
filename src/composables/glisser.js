// Placer sur la carte un pion hors carte (réserves, OKW, von der Heydte, panneau de l'IA) : un clic le choisit, un clic sur un hex le pose.
import { reactive } from 'vue'

/** État partagé : hex surligné sous le pointeur, pion choisi à déployer, aperçu de carte. */
export const glisse = reactive({ hl: null, depl: null, apercu: null })

/**
 * Choisit un pion : il suit le pointeur jusqu'au clic sur un hex, traité par MapBoard
 * (qui connaît la caméra et la grille). Un second clic sur le même pion annule le choix.
 */
export function choisirPion(e, s, src) {
  if (glisse.depl?.id === s.id) { annulerChoix(); return }
  glisse.depl = { id: s.id, src, loc: s.loc, x: e.clientX, y: e.clientY }
}
export function annulerChoix() { glisse.depl = null; glisse.hl = null }
