// Données du jeu : cartes, jetons, pions et mises en place des trois modes.
// Les images sont des fichiers de public/img ; le manifeste fait le lien nom d'origine → fichier.
import commun from '../data/commun.json'
import deuxJoueurs from '../data/deux-joueurs.json'
import soloAllemand from '../data/solo-allemand.json'
import soloAllie from '../data/solo-allie.json'
import manifeste from '../data/images.json'

const BASE = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) || './'

/** URL de chaque image, par son nom d'origine dans le module VASSAL. */
export const IMGS = Object.fromEntries(Object.entries(manifeste).filter(([k]) => k[0] !== '@').map(([k, v]) => [k, BASE + v]))
/** Plateaux : cartes et pistes de chaque mode. */
export const PICS = Object.fromEntries(Object.entries(manifeste).filter(([k]) => k[0] === '@').map(([k, v]) => [k.slice(1), BASE + v]))

/**
 * Assemble les données d'une partie : le tronc commun plus la carte, le calendrier et les scénarios du mode.
 * @param {'2p'|'solo'} mode
 * @param {'G'|'A'} camp  en solo, le camp que mène le joueur
 */
export function donneesPour(mode, camp) {
  const solo = mode === 'solo', soloA = solo && camp === 'A'
  const D = structuredClone({ ...commun, ...deuxJoueurs })
  D.p2 = { scen: D.scen }
  D.gs = soloAllemand
  D.as_ = soloAllie
  if (solo) Object.assign(D, structuredClone(soloA ? soloAllie : soloAllemand))
  return D
}

/** Nom des images de plateau (carte, piste du calendrier) selon le mode. */
export const plateaux = (mode, camp) => {
  const solo = mode === 'solo', soloA = solo && camp === 'A'
  return { carte: PICS[soloA ? 'asmap' : solo ? 'gsmap' : 'p2map'], piste: PICS[soloA ? 'astrack' : solo ? 'gstrack' : 'p2track'] }
}

export const SCENARIOS = deuxJoueurs.scen
