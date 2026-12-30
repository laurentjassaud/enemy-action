// Photo de la table : traduit les pions et les marqueurs posés sur la carte en une `Situation`.
import VAL from '../../data/valeurs-pions.json'
import { pontsDe } from '../../lib/ponts.js'
import * as T from './terrain.js'
import { Situation } from './situation.js'

const { HEX } = T
/** Marqueurs de ravitaillement, du faible à l'isolé. */
export const SUPS = ['', 'Low_Supply', 'Out_Of_Supply', 'Isolated']

/**
 * @param table  la table de jeu
 * @param {(s:Object)=>Object} complement  état propre au mode, ajouté à celui de la situation
 */
export function creerPhoto(table, complement) {
  const { S, PH, byId, lvOf, imgOf } = table
  const surCarte = s => s.loc === 'map'
  /** Marqueurs de la carte : « image@hex ». */
  const marques = () => { const m = new Set(); for (const s of S) if (s.loc === 'map' && byId[s.id].mk) m.add(byId[s.id].img + '@' + s.hex); return m }
  const unite = (s, m = marques()) => {
    const la = img => surCarte(s) && m.has(`${img}@${s.hex}`)
    const p = byId[s.id], [f, t, mv, q = ''] = VAL[imgOf(s)] || [2, 'i', 3], sd = p.fm.sd, n = sd === 'A' ? 'Allied' : 'German'
    let sup = s.sup || 0
    for (let i = 1; i < 4; i++) if (la(`${SUPS[i]}_${n}.png`)) sup = Math.max(sup, i)
    return { id: s.id, sd, hex: s.hex, f, t, mv, q, sup, pas: p.stn ? p.stn[Math.min(lvOf(s), p.stn.length - 1)] : 1, sel: p.sel ? p.sel[Math.min(lvOf(s), p.sel.length - 1)] : p.us ? p.us[Math.min(lvOf(s), p.us.length - 1)][2] : 99,
      co: p.fm.co, dv: p.fm.dv, un: p.fm.un, disp: !!s.disp || la(`Dispursed_${n}.png`), oof: !!s.oof || la('Out_Of_Fuel.png') }
  }
  const photo = () => {
    const us = [], e = { jour: PH.day, ip: { A: new Set(), G: new Set() }, barrages: new Set(), detach: new Set(), detruits: new Set(), villes: { ...PH.villes }, ponts: { ...PH.ponts }, traverses: new Set(PH.trav || []) }
    const m = marques()
    for (const s of S) {
      if (!surCarte(s) || !HEX[s.hex]) continue
      const p = byId[s.id]
      if (!p.mk) { if (p.fm?.sd) us.push(unite(s, m)); continue }
      if (p.img === 'Improved_Position_Allied.png') e.ip.A.add(s.hex); else if (p.img === 'Improved_Position_German.png') e.ip.G.add(s.hex)
      else if (p.img === 'Roadblock.png') e.barrages.add(s.hex); else if (p.img === 'German_Detachment.png') e.detach.add(s.hex)
      else if (table.estPontDetruit(s.id) && pontsDe(s.hex).length) { const c = T.cotePont(s.hex, (table.rotationDe(s) + 270) % 360); if (c) e.detruits.add(c) }
      else if (/^Control_/.test(p.img) && T.estVille(s.hex)) e.villes[s.hex] = p.img.includes('German') ? 'G' : 'A'
    }
    for (const h of e.detach) if (T.estVille(h)) e.villes[h] = 'G'
    for (const u of us) if (T.estVille(u.hex)) e.villes[u.hex] = u.sd
    return new Situation(us, Object.assign(e, complement(e, us)))
  }
  return { unite, photo }
}
