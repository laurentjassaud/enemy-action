// Géométrie des hex de la carte : sommets en haut, rangées horizontales.
// Un hex s'écrit « rrcc » : rangée sur deux chiffres, colonne sur deux chiffres (la colonne croît vers l'ouest).

/** Centre en pixels (repère de l'image de la carte) d'un hex. */
export function centre(G, hex) {
  const r = +hex.slice(0, 2), c = +hex.slice(2)
  return r % 2 ? [G.X0 + (7 - c) * G.W, G.Y0 + r * G.H] : [G.X0 + G.W / 2 + (6 - c) * G.W, G.Y0 + r * G.H]
}

/** Hex le plus proche d'un point de la carte. */
export function hexEn(G, x, y) {
  const r = Math.round((y - G.Y0) / G.H)
  let best = null
  for (const rr of [r - 1, r, r + 1]) {
    if (rr < 0) continue
    const off = rr % 2 ? 0 : G.W / 2, c = Math.round((x - G.X0 - off) / G.W)
    for (const cc of [c - 1, c, c + 1]) {
      const cx = G.X0 + off + cc * G.W, cy = G.Y0 + rr * G.H, d = (cx - x) ** 2 + (cy - y) ** 2, col = rr % 2 ? 7 - cc : 6 - cc
      if (col >= 0 && (!best || d < best[0])) best = [d, String(rr).padStart(2, '0') + String(col).padStart(2, '0')]
    }
  }
  return best ? best[1] : null
}

/** Coordonnées « doublées » d'un hex : voisins à (±2,0) et (±1,±1). */
export const doubles = h => { const r = +h.slice(0, 2), c = +h.slice(2); return [2 * (7 - c) - (r % 2 ? 0 : 1), r] }
const versHex = (x, y) => {
  const c = 7 - (x + (y % 2 ? 0 : 1)) / 2
  if (y < 1 || y > 40 || !Number.isInteger(c) || c < 1 || c > 45) return null
  return String(y).padStart(2, '0') + String(c).padStart(2, '0')
}
/** Distance en hex entre deux hex. */
export const distance = (a, b) => {
  const [x1, y1] = doubles(a), [x2, y2] = doubles(b), dx = Math.abs(x1 - x2), dy = Math.abs(y1 - y2)
  return dy + Math.max(0, (dx - dy) / 2)
}
/** Les six hex voisins (ceux qui existent). */
export const voisins = h => {
  const [x, y] = doubles(h)
  return [[x + 2, y], [x - 2, y], [x + 1, y + 1], [x - 1, y + 1], [x + 1, y - 1], [x - 1, y - 1]].map(([a, b]) => versHex(a, b)).filter(Boolean)
}
export const colonne = h => +h.slice(2)
export const rangee = h => +h.slice(0, 2)
