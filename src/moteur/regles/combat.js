// Combat (13.0) : rapport de forces, jetons, touches, retraites et avances. Fonctions sans effet sur l'état.
import J from '../../data/jetons.json'
import { distance, doubles } from '../../lib/hex.js'
import * as T from './terrain.js'
import { autre, force, pas, meca } from './situation.js'

const { HEX, vois } = T
/**
 * Un combat en cours, tel que les règles le regardent.
 * @typedef {{sd:'A'|'G', att:import('./situation.js').Unite[], def:import('./situation.js').Unite[], hex:string,
 *   tacA:string[], tacD:string[], jour:number, ip:boolean, voisin:boolean, as?:boolean}} Combat  sd = camp de l'attaquant ; as = règles Allied Solo
 */
const a = (l, ...n) => n.some(x => l.includes(x))
const ARTILLERIE = ['Artillery', 'Corps Artillery', 'Artillery Barrage', 'Fixed Artillery']
const GENIE = ['Engineers', 'Combat Engineers']
const BLINDES = ['Tank Battalion', 'Panzer Battalion']

/** Rapport attaquant / défenseur, terrain et tactiques compris (13.41). */
export function rapport(s, c) {
  const riv = c.att.filter(u => s.gue(u.hex, c.hex) || T.estRiviere(u.hex, c.hex)), sec = c.att.filter(u => !riv.includes(u))
  let A = force(sec) + Math.floor(force(riv) / 2); if (a(c.tacA, ...BLINDES)) A++; if (a(c.tacA, ...GENIE)) A++
  let D = force(c.def); if (T.estCite(c.hex) || (c.sd === 'A' && HEX[c.hex].ww)) D *= 2; if (a(c.tacD, ...BLINDES)) D++
  return [A, Math.max(1, D)]
}
export const forceAttaque = (us, hex) => { const riv = us.filter(u => T.estRiviere(u.hex, hex)); return force(us.filter(u => !riv.includes(u))) + Math.floor(force(riv) / 2) }
/** Attaque de flanc : trois hex, ou deux hex non adjacents ; jamais contre un bourg ou une ville. */
export const flanc = (hexs, cible) => { const l = [...new Set(hexs)]; return !T.estVille(cible) && (l.length >= 3 || (l.length === 2 && distance(l[0], l[1]) > 1)) }
const affaibli = us => us.length > 0 && us.every(u => u.disp || u.sup || u.oof)
const aBlinde = (us, tac) => us.some(u => u.t === 'a' || u.t === 'c') || a(tac, ...BLINDES)
const interarmes = (us, tac) => us.some(u => u.t === 'c') || (aBlinde(us, tac) && us.some(u => u.t === 'i' || u.t === 'm'))

/** La situation inscrite sur une face de jeton s'applique-t-elle à ce combat ? */
export function sApplique(code, s, c, nTires) {
  const [A, D] = rapport(s, c), m = code.match(/^(>=|<|>)([\d.]+)$/)
  if (m) { const n = +m[2] * D; return m[1] === '>=' ? A >= n : m[1] === '<' ? A < n : A > n }
  if (/^[CTFWBD]+$/.test(code)) { const h = HEX[c.hex], t = { C: 'D' }[h.t] || h.t; return code.includes(t) || (h.v === 2 && code.includes('C')) || (h.v === 1 && code.includes('T')) }
  const infil = c.tacA.includes('Infantry Infiltration'), gros = nTires >= 7
  const all = c.sd === 'A' ? c.tacA : c.tacD, ger = c.sd === 'G' ? c.tacA : c.tacD
  switch (code) {
    case 'armee5': return c.sd === 'A' || c.att.filter(u => T.armeeAllemande(u.co) === 5).length * 2 >= c.att.length
    case 'gros': return gros
    case 'gros16': return gros || c.jour === 16
    case 'gros17': return gros || c.jour <= 17
    case 'eliteA': return c.att.some(u => u.q === 'e')
    case 'eliteD': return c.def.some(u => u.q === 'e')
    case 'vertA': return c.att.some(u => u.q === 'v')
    case 'vertD': return c.def.some(u => u.q === 'v')
    case 'affaibli': return affaibli(c.def)
    case 'voisin': return c.voisin
    case 'artA': return a(c.tacA, ...ARTILLERIE)
    case 'artD': return a(c.tacD, ...ARTILLERIE)
    case 'avionA': return all.includes('Airpower')
    case 'avionG': return ger.includes('Airpower')
    case 'genie': return a(c.tacA, ...GENIE)
    case 'flanc': return flanc(c.att.map(u => u.hex), c.hex) || (infil && !T.estVille(c.hex))
    case 'unhex': return new Set(c.att.map(u => u.hex)).size === 1 && !infil
    case 'blindeA': return aBlinde(c.att, c.tacA) && !aBlinde(c.def, c.tacD)
    case 'blindeD': return aBlinde(c.def, c.tacD) && !aBlinde(c.att, c.tacA)
    case 'interA': return interarmes(c.att, c.tacA) && !interarmes(c.def, c.tacD)
    case 'interD': return interarmes(c.def, c.tacD) && !interarmes(c.att, c.tacA)
    case 'reco': return c.sd === 'G' && c.def.some(u => u.t === 'r')
    case 'ip': return c.ip
  }
  throw new Error('situation de jeton inconnue : ' + code)
}
/** Face retenue d'un jeton : 0 recto, 1 verso, ou null. Si les deux s'appliquent, celle marquée P (13.41). */
export function faceRetenue(n, s, c, nTires) {
  const f = J[n].map(x => x.split('|')), ok = f.map(x => sApplique(x[0], s, c, nTires))
  if (ok[0] && ok[1]) return f[1][2] ? 1 : 0
  return ok[0] ? 0 : ok[1] ? 1 : null
}
/** Touches cumulées de tous les jetons tirés ; « gros combat » dépend du nombre tiré, tout est donc relu à chaque jeton. */
export function touches(jetons, s, c) {
  let A = 0, D = 0; const faces = {}
  for (const n of jetons) {
    const f = faceRetenue(n, s, c, jetons.length); faces[n] = f; if (f === null) continue
    for (const x of J[n][f].split('|')[1].split(' ')) {
      const k = x[0], v = +x.slice(1)
      if (k === 'A' || (k === 'G' && c.sd === 'G') || (k === 'U' && c.sd === 'A')) A += v; else D += v
    }
  }
  return { A, D, faces }
}
/** Bourg, ville, position améliorée, ou Westwall pour l'Allemand : une touche de moins au défenseur (13.5). */
export const abri = c => T.estVille(c.hex) || c.ip || (c.sd === 'A' && !!HEX[c.hex].ww)
export function touchesNettes(t, c) {
  let { A, D } = t; if (abri(c)) D--
  if (c.def.every(u => u.sup >= 3)) A = 0; else if (c.def.every(u => u.disp || u.sup === 2 || u.oof)) A--
  if (c.as && c.sd === 'G' && c.tacA.includes('Assault Coordination')) A--
  return { A: Math.max(0, A), D: Math.max(0, D) }
}
/** Nombre minimal et maximal de jetons (13.4). */
export function tirage(c) {
  const min = pas(c.def), elite = c.att.some(u => u.q === 'e') ? 1 : 0
  let max = c.att.filter(u => u.f > 0).length + c.tacA.length + elite + c.att.filter(u => u.pas >= 3).length
  if (c.def.every(u => u.sup >= 3)) max += 2; else if (c.def.every(u => u.sup >= 2)) max += 1
  if (c.tacD.includes('Screen')) max -= 2
  return { min, max: Math.max(min, max) }
}
/** Touches allemandes suffisantes pour éliminer la pile : l'Allié rompt le combat (13.42). */
export function seuilElimination(s, c) {
  const enc = s.encercle(c.hex, 'G') && !vois(c.hex).some(v => s.pile('G', v).some(u => !u.sup))
  return pas(c.def) + 2 - (enc ? 1 : 0) + (abri(c) ? 1 : 0)
}

// ---------- retraites (13.7) ----------
/**
 * Hex où la pile peut reculer d'un hex, dans l'ordre des priorités ; `cout` = pas perdu en route.
 * @param {string|null} origine hex du combat, dont un second recul doit s'éloigner de deux hex
 */
export function retraites(s, us, origine = null, encore = false) {
  const sd = us[0].sd, e = autre(sd), h = us[0].hex, m = us.some(meca), out = []
  if (us.some(u => u.oof || u.mv === 0 || (u.sup >= 3 && meca(u)))) return out
  if (origine && us.some(u => u.sup >= 3)) return out
  for (const v of vois(h)) {
    if (s.pile(e, v).length || (T.estVille(v) && s.ville(v) === e)) continue
    if (origine && distance(origine, v) !== 2) continue
    const la = s.pile(sd, v).filter(q => !us.some(u => u.id === q.id))
    if (sd === 'A' && HEX[v].ww && !la.length) continue
    if (sd === 'G' && s.e.barrages.has(v)) continue
    if (sd === 'A' && s.e.as && s.e.detach.has(v)) continue
    if (!encore && (la.length + us.length > 3 || pas(la) + pas(us) > 6)) continue
    const z = s.zoc(e).has(v), rav = la.some(u => !u.sup)
    const p = !z ? 1 : rav ? 2 : !la.length && s.ravitaille(sd, v) ? 3 : 4
    const dur = s.gue(h, v) || (HEX[v].t === 'F' && !T.estVille(v) && !s.route(h, v)) || (sd === 'G' && !s.e.as && s.e.jour < 20 && us.some(u => T.zoneArmee(u.co, h) && !T.zoneArmee(u.co, v)))
    out.push({ hex: v, p, cout: p > 2 ? 1 : 0, dur: dur ? 1 : 0 })
  }
  return out.sort((x, y) => x.p - y.p || x.dur - y.dur)
}
/** Choix permis au joueur : la meilleure priorité, sauf si elle élimine la pile et qu'une autre la sauve (13.72). */
export function retraitesPermises(l, pasPile) {
  const vivants = l.filter(x => x.cout < pasPile), src = vivants.length ? vivants : l; if (!src.length) return []
  return src.filter(x => x.p === src[0].p && x.dur === src[0].dur)
}
/** Retraite alliée : bourg ou ville, puis au plus près de la flèche de repli, puis à l'ouest. */
export function retraiteAlliee(s, us, origine, encore) {
  const l = retraitesPermises(retraites(s, us, origine, encore), pas(us)); if (!l.length) return null
  const h = us[0].hex, w = HEX[h].fl?.[2] || 'W', k = x => [T.estVille(x.hex) ? 0 : 1, T.ecartDir(T.dirDe(h, x.hex), w), -T.col(x.hex)]
  return l.sort((x, y) => { const p = k(x), q = k(y); return p[0] - q[0] || p[1] - q[1] || p[2] - q[2] })[0]
}
/** Chance de tenue du défenseur allié (13.52, priorité D). */
export function chanceTenue(s, us, attHexs, origine, dejaRecule) {
  const h = us[0].hex, r = retraites(s, us, origine, true)
  return T.hv(h) + pas(us) + (!dejaRecule && attHexs.length && attHexs.every(x => T.estRiviere(x, h)) ? 2 : 0)
    - (s.encercle(h) || !s.enCom('A', h) ? 3 : 0) + (r.length && r.every(x => x.cout) ? 4 : 0) + (dejaRecule ? 2 : 0)
}
/** Unité alliée qui perd le prochain pas : pile la plus nombreuse, puis unité à plusieurs pas au numéro le plus haut (13.6). */
export function perteAlliee(us, dejaU, dejaH) {
  const h0 = us.filter(u => !dejaH[u.hex]), l0 = h0.length ? h0 : us, n0 = l0.filter(u => !dejaU[u.id]), l = n0.length ? n0 : l0
  const hexs = [...new Set(l.map(u => u.hex))].sort((x, y) => pas(us.filter(u => u.hex === y)) - pas(us.filter(u => u.hex === x)))
  const p = l.filter(u => u.hex === hexs[0]), multi = p.filter(u => u.pas > 1)
  return (multi.length ? multi : p).sort((x, y) => y.sel - x.sel)[0]
}
/** Avance alliée (13.83) : dé maximal qui fait avancer (10 = automatique, 0 = non). */
export function chanceAvance(de, vers, nDeja) {
  const f = HEX[de].fl || [], d = T.dirDe(de, vers)
  if (d === f[0] || HEX[vers].pv) return [10, 7, 0][nDeja] ?? 0
  if (d === f[1] || T.estVille(vers)) return [8, 4, 0][nDeja] ?? 0
  return [3, 0, 0][nDeja] ?? 0
}

// ---------- défense et avance allemandes du solo allié ----------
/** Retraite allemande (12.7 AS) : éviter les flèches, puis leurs voisines, puis vers l'est, puis vers Prüm. `fl` = directions des flèches de l'hex. */
export function retraiteAllemande(s, us, origine, encore, fl) {
  const l = retraitesPermises(retraites(s, us, origine, encore), pas(us)); if (!l.length) return null
  const h = us[0].hex, k = x => { const d = T.dirDe(h, x.hex); return [fl.includes(d) ? 1 : 0, fl.some(f => T.ecartDir(d, f) === 1) ? 1 : 0, -doubles(x.hex)[0], distance(x.hex, '1203')] }
  return l.map(x => [k(x), x]).sort(([a], [b]) => { for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0 })[0][1]
}
/** Chance de tenue du défenseur allemand (12.52 AS, priorité D) ; `hv` = valeur de tenue de l'hex. */
export function tenueAllemande(s, us, attHexs, hv, origine, dejaRecule) {
  const h = us[0].hex, r = retraites(s, us, origine, true)
  return hv + pas(us) + (attHexs.length && attHexs.every(x => T.estRiviere(x, h)) ? 2 : 0) - (s.ravitaille('G', h, true) ? 0 : 2)
    + (r.length && r.every(x => x.cout) ? 2 : 0) + (dejaRecule ? 3 : 0)
}
/** Unité allemande qui perd le prochain pas (12.6 AS) : 4 pas, puis 2 ou 3, puis 1 ; pile la plus nombreuse, puis numéro le plus haut. */
export function perteAllemande(us, dejaU, dejaH) {
  const n0 = us.filter(u => !dejaU[u.id]), l0 = n0.length ? n0 : us, h0 = l0.filter(u => !dejaH[u.hex]), l = h0.length ? h0 : l0
  const rg = u => u.pas >= 4 ? 0 : u.pas > 1 ? 1 : 2, pile = h => pas(us.filter(u => u.hex === h))
  return [...l].sort((x, y) => rg(x) - rg(y) || pile(y.hex) - pile(x.hex) || y.sel - x.sel)[0]
}
