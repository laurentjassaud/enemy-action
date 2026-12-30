// Carte « solo allié » : valeurs de tenue et flèches de mouvement allemandes, relevées sur le plateau.
// Le reste du terrain (routes, rivières, bourgs, Westwall) est celui de terrain.js.
import T from '../../data/terrain-solo-allie.json'
import { distance, doubles } from '../../lib/hex.js'
import { PONTS, vois } from './terrain.js'

export const hvG = h => T.hv[h] || 0
/** Ni détachement, ni marqueur généré dans les hex de bord et leurs voisins (15.1). */
export const loinDuBord = h => vois(h).length === 6 && vois(h).every(v => vois(v).length === 6)

const ANGLE = { E: 0, SE: 60, SW: 120, W: 180, NW: 240, NE: 300 }
const enXY = h => { const [x, y] = doubles(h); return [x / 2, y * Math.sqrt(3) / 2] }
const proches = new Map()
/** Pont le plus proche dans une direction, à trois hex au plus. */
export function pontVers(h, d) {
  const k = h + d; if (proches.has(k)) return proches.get(k)
  const [x, y] = enXY(h); let best = null
  for (const c of PONTS) {
    const a = c.slice(0, 4), b = c.slice(4); if (Math.min(distance(a, h), distance(b, h)) > 3) continue
    const [ax, ay] = enXY(a), [bx, by] = enXY(b), dx = (ax + bx) / 2 - x, dy = (ay + by) / 2 - y, n = Math.hypot(dx, dy)
    const e = Math.abs(((Math.atan2(dy, dx) * 180 / Math.PI - ANGLE[d]) % 360 + 540) % 360 - 180)
    if (e <= 45 && (!best || n + e / 90 < best.n)) best = { c, n: n + e / 90 }
  }
  proches.set(k, best?.c || null); return best?.c || null
}
/**
 * Flèches d'un hex pour une armée : [primaire, secondaire], null quand il n'y en a pas.
 * Une flèche peut être réservée à une armée (5, 6, 7) ou exiger que le pont le plus proche dans sa direction soit intact (B).
 */
export function fleches(h, armee, detruits) {
  const out = [null, null], rang = [0, 0]
  for (const t of (T.fleches[h] || '').split(' ').filter(Boolean)) {
    const [d, c = ''] = t.split(':'), D = d.toUpperCase(), i = d === D ? 0 : 1, a = c.replace('B', '')
    if (a && a !== String(armee)) continue
    if (c.includes('B') && detruits.has(pontVers(h, D))) continue
    const r = a ? 2 : 1; if (r > rang[i]) { out[i] = D; rang[i] = r }
  }
  return out
}
export const aFleches = Object.keys(T.fleches)
export const conditions = T.fleches
