// Côtés d'hex franchis par un pont, relevés sur la carte (les trois plateaux ont la même géographie).
// Chaque pont est noté une fois, depuis l'un de ses deux hex : vers l'est, le sud-est ou le sud-ouest.
import { doubles } from './hex.js'

const PONTS = {
  E: `0117 0515 0617 0711 0812 0818 0927 1107 1126 1207 1407 1421 1427 1523 1628 1708
    1710 1717 1803 1904 2107 2111 2208 2303`,
  SE: `0116 0117 0319 0402 0415 0421 0508 0526 0527 0609 0712 0718 1226 1421 1423 1515
    1517 1521 1817 2207 2208 2214`,
  SW: `0116 0302 0514 0526 0709 0711 0712 0717 0918 1005 1017 1215 1224 1225 1412 1421
    1907 2202 2303 2308 2419`,
}
/** Angle à l'écran de chaque direction, en degrés dans le sens horaire depuis l'est, et pas en coordonnées doublées. */
const DIR = { E: [0, 2, 0], SE: [60, 1, 1], SW: [120, -1, 1] }

const parHex = new Map()
const noter = (x, y, a) => { const k = x + ',' + y; parHex.set(k, [...(parHex.get(k) || []), a]) }
for (const [d, liste] of Object.entries(PONTS)) for (const h of liste.split(/\s+/)) {
  const [a, dx, dy] = DIR[d], [x, y] = doubles(h)
  noter(x, y, a); noter(x + dx, y + dy, a + 180)
}

/** Angles des ponts d'un hex, dans le sens horaire depuis l'est. */
export const pontsDe = h => [...(parHex.get(doubles(h).join()) || [])].sort((a, b) => a - b)

const ecart = (a, b) => { const e = Math.abs(a - b) % 360; return Math.min(e, 360 - e) }
/** Pont de l'hex le plus proche d'une direction (dx, dy) depuis son centre ; null si l'hex n'a pas de pont. */
export const pontVers = (h, dx, dy) => {
  const vise = Math.atan2(dy, dx) * 180 / Math.PI
  return pontsDe(h).reduce((m, a) => m === null || ecart(a, vise) < ecart(m, vise) ? a : m, null)
}
