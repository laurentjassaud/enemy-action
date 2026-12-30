// Terrain de la carte « solo allemand » : hex, routes, rivières, ponts, bords, zones des corps, Meuse.
// Relevé sur le plateau : t = terrain dominant (C dégagé, B accidenté, W bois, F forêt), hv = Hold Value,
// pos = position alliée (HV cerclée), v = 1 bourg / 2 ville, pv = points de victoire, ww = Westwall,
// fl = [flèche primaire, secondaire, repli].
import T from '../../data/terrain-solo-allemand.json'
import { doubles } from '../../lib/hex.js'
import { pontsDe } from '../../lib/ponts.js'

export const HEX = T.hexs
export const TOUS = Object.keys(HEX)
/** Directions dans le sens horaire depuis l'est, et pas en coordonnées doublées. */
export const DIRS = ['E', 'SE', 'SW', 'W', 'NW', 'NE']
const PAS = { E: [2, 0], SE: [1, 1], SW: [-1, 1], W: [-2, 0], NW: [-1, -1], NE: [1, -1] }
const parXY = new Map(TOUS.map(h => [doubles(h).join(), h]))

/** Voisin d'un hex dans une direction, ou null hors de la carte. */
export const versDir = (h, d) => { const [x, y] = doubles(h), [a, b] = PAS[d]; return parXY.get(`${x + a},${y + b}`) || null }
const VOIS = Object.fromEntries(TOUS.map(h => [h, DIRS.map(d => versDir(h, d)).filter(Boolean)]))
/** Voisins d'un hex, limités aux hex de la carte. */
export const vois = h => VOIS[h] || []
/** Direction d'un hex vers un hex adjacent. */
export const dirDe = (a, b) => DIRS.find(d => versDir(a, d) === b) || null
/** Écart entre deux directions, de 0 (même sens) à 3 (opposées). */
export const ecartDir = (a, b) => { const e = Math.abs(DIRS.indexOf(a) - DIRS.indexOf(b)); return Math.min(e, 6 - e) }
/** Clé d'un côté d'hex, la même vue des deux hex. */
export const cote = (a, b) => a < b ? a + b : b + a

const cotes = l => { const s = new Set(); for (const [d, t] of Object.entries(l)) for (const h of t.split(' ')) { const v = versDir(h, d); if (v) s.add(cote(h, v)) } return s }
const RIVIERES = cotes(T.rivieres), ROUTES = cotes(T.routes)
export const estRiviere = (a, b) => RIVIERES.has(cote(a, b))
export const aRoute = (a, b) => ROUTES.has(cote(a, b))
export const estPont = (a, b) => estRiviere(a, b) && aRoute(a, b)
/** Hex traversé par une route. */
const SUR_ROUTE = new Set(); for (const c of ROUTES) { SUR_ROUTE.add(c.slice(0, 4)); SUR_ROUTE.add(c.slice(4)) }
export const hexRoute = h => SUR_ROUTE.has(h)
/** Côté que désigne le pont d'angle `a` (degrés, sens horaire depuis l'est) de l'hex. */
export const cotePont = (h, a) => { const v = versDir(h, DIRS[a / 60]); return v && pontsDe(h).includes(a) ? cote(h, v) : null }
export const PONTS = [...RIVIERES].filter(c => ROUTES.has(c))

export const estVille = h => !!HEX[h]?.v
export const estCite = h => HEX[h]?.v === 2
export const hv = h => HEX[h]?.hv || 0
export const col = h => +h.slice(2)
export const rang = h => +h.slice(0, 2)

// ---------- bords de carte (14.0) ----------
const BORD = new Set(TOUS.filter(h => vois(h).length < 6))
/** Bord est, et portions des bords nord et sud qui contiennent le Westwall ou sont plus à l'est. */
export const bordAllemand = h => BORD.has(h) && (col(h) === 1 || (rang(h) <= 2 && col(h) <= 4) || (rang(h) >= 25 && col(h) <= 2))
export const bordAllie = h => BORD.has(h) && !bordAllemand(h)
export const bordOuest = h => BORD.has(h) && col(h) >= 18 && (rang(h) > 1 || col(h) === 30)
/** Hex de bord dont une route sort de la carte. */
const SORTIES = {
  A: '0129 0126 0123 0121 0119 0113 0109 0206 0205 0429 0730 0930 1229 1429 1729 1827 1926 2024 2123 2221 2419 2518 2615 2614 2608 2606 2605 2603'.split(' '),
  G: '0201 0401 0601 0701 0801 1101 1701 1901 2301 2401'.split(' '),
}
export const sorties = sd => SORTIES[sd]

// ---------- Meuse : rive gauche par remplissage depuis le coin nord-ouest ----------
const sambre = (a, b) => { const r = [rang(a), rang(b)].sort((x, y) => x - y); return r[0] === 5 && r[1] === 6 && Math.min(col(a), col(b)) >= 26 && Math.max(col(a), col(b)) >= 27 }
const OUEST = new Set(['0130'])
for (const f = ['0130']; f.length;) { const h = f.pop(); for (const v of vois(h)) if (!OUEST.has(v) && (!estRiviere(h, v) || sambre(h, v))) { OUEST.add(v); f.push(v) } }
/** Hex à l'ouest de la Meuse. */
export const ouestMeuse = h => OUEST.has(h)
export const bordeMeuse = h => vois(h).some(v => OUEST.has(v) !== OUEST.has(h) && estRiviere(h, v))

// ---------- zones ----------
const sudLigne2 = h => rang(h) >= 12 || (rang(h) === 11 && col(h) <= 10)
const sudLigne4 = h => { const r = rang(h), c = col(h); return r >= 22 || (r === 21 && c <= 11) || (r === 20 && c <= 9) || (r === 19 && c <= 8) }
/** Zone de déploiement d'un corps allié (11.8). */
export const zoneCorps = (co, h) => ({ V: rang(h) <= 7, VII: !sudLigne2(h), XVIII: rang(h) <= 14, VIII: sudLigne2(h), III: rang(h) >= 15, XII: sudLigne4(h), XXX: ouestMeuse(h) })[co] ?? true
const ARMEE_G = { ISS: 6, IISS: 6, LXVII: 6, LVIII: 5, LXVI: 5, XLVII: 5, LXXX: 7, LXXXV: 7, LIII: 7 }
export const armeeAllemande = co => ARMEE_G[co] || 0
/** Limites d'armée allemandes jusqu'au 19 décembre (11.7). */
export const zoneArmee = (co, h) => { const a = ARMEE_G[co]; return a === 6 ? !sudLigne2(h) : a === 5 ? rang(h) >= 8 && !sudLigne4(h) : a === 7 ? rang(h) >= 15 : true }
/** Armée américaine d'un corps ; le XXX Corps compte dans la 1re armée (9.63). */
export const armeeAlliee = co => ['III', 'VIII', 'XII'].includes(co) ? 3 : 1

/** Coût d'entrée hors route (PM non mécanisé / mécanisé). */
export const coutTerrain = (h, meca) => estCite(h) ? 1 : ({ C: [1, 1], B: [1, 2], W: [1, 3], F: [2, 4] })[HEX[h].t][meca ? 1 : 0]
/** Propriétaire d'un bourg au début du jeu : allemand à l'est du Westwall. */
const VILLES_G = new Set(['0302', '0402', '0801', '1203', '1902'])
export const proprietaireInitial = h => VILLES_G.has(h) ? 'G' : 'A'
/** Ponts allemands au début du jeu (16.2) : les quatre détruits sur l'Our, les trois intacts sur la Prüm. */
export const PONTS_G = new Set(['1707', '1907', '2106', '2303', '1802', '1903', '2202'].flatMap(h => pontsDe(h).filter(a => [120, 180, 240].includes(a)).map(a => cotePont(h, a))).filter(Boolean))
