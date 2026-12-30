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

// Le solo allemand n'a pas de réserve de marqueurs dans le module : on reprend ceux du solo allié,
// avec davantage de positions améliorées et de ponts détruits, que l'IA pose souvent.
const SANS_OBJET = ['German_Detachment.png', 'Exit.png', 'Fuel_Yes.png'], EN_PLUS = { 'Improved_Position_Allied.png': 12, 'Blown_Bridge.png': 5 }
function reserveDeMarqueurs(o) {
  const l = soloAllie.scen['4'].pieces.filter(p => p.pool && !SANS_OBJET.includes(p.pool))
  for (const [img, n] of Object.entries(EN_PLUS)) { const m = l.find(p => p.pool === img); for (let i = 0; i < n; i++) l.push({ ...m, id: `${m.id}+${i}` }) }
  return l.map((p, i) => ({ ...structuredClone(p), id: 'mk_' + p.id, o: o + i }))
}

// Solo allié : l'IA allemande laisse beaucoup de détachements et de positions améliorées, le module n'en fournit pas assez.
const EN_PLUS_ALLIE = { 'German_Detachment.png': 46, 'Improved_Position_German.png': 10 }
const marqueursEnPlus = pieces => Object.entries(EN_PLUS_ALLIE).flatMap(([img, n]) => {
  const m = pieces.find(p => p.pool === img); return Array.from({ length: n }, (_, i) => ({ ...structuredClone(m), id: `plus_${img.split('_')[1]}_${i}`, loc: 'pool', o: pieces.length + i }))
})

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
  if (solo && !soloA) for (const sc of Object.values(D.scen)) sc.pieces.push(...reserveDeMarqueurs(sc.pieces.length))
  if (soloA) for (const sc of Object.values(D.scen)) sc.pieces.push(...marqueursEnPlus(sc.pieces))
  return D
}

/** Nom des images de plateau (carte, piste du calendrier) selon le mode. */
export const plateaux = (mode, camp) => {
  const solo = mode === 'solo', soloA = solo && camp === 'A'
  return { carte: PICS[soloA ? 'asmap' : solo ? 'gsmap' : 'p2map'], piste: PICS[soloA ? 'astrack' : solo ? 'gstrack' : 'p2track'] }
}

export const SCENARIOS = deuxJoueurs.scen
