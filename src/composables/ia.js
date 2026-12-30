// Accès au moteur solo pour les composants du panneau de l'IA.
import { usePartie } from '../stores/partie.js'

/** @returns {{t, PH, K, CARD, IMGS, gs, act}} `gs` : lecture du moteur solo ; `act` : actions du panneau. */
export function useIA() {
  const { t } = usePartie()
  return { t, PH: t.PH, K: t.K, CARD: t.CARD, IMGS: t.IMGS, gs: t.GS, act: t.GS.actions }
}
