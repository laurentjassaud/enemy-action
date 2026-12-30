import { describe, it, expect } from 'vitest'
import { creerTable } from '../src/moteur/table.js'
import { creerSoloAllemand } from '../src/moteur/soloAllemand.js'
import { creerSoloAllie } from '../src/moteur/soloAllie.js'
import { pontsDe, pontVers } from '../src/lib/ponts.js'

const E = 0, SE = 60, SW = 120, W = 180, NW = 240, NE = 300
const table = (mode, side, scen, moteur) => { const t = creerTable({ mode, side, scen }, null); t.demarrer(moteur); return t }

describe('ponts', () => {
  it('un pont est vu depuis ses deux hex', () => {
    expect(pontsDe('1708')).toEqual([E]); expect(pontsDe('1707')).toEqual([W])
    expect(pontsDe('0811')).toEqual([W, NW, NE]); expect(pontsDe('1010')).toEqual([])
    expect(pontVers('1010', 5, 5)).toBe(null)
  })
  it.each([['2p', 'G', null], ['solo', 'G', creerSoloAllemand], ['solo', 'A', creerSoloAllie]])('à la mise en place, chaque pont détruit désigne un pont (%s %s)', (mode, side, moteur) => {
    const attendu = { '0712': SW, '0811': W, 1118: NE, 1515: SE, 1707: W, 1907: SW, 2106: W, 2107: E, 2303: SW }
    let n = 0
    for (const scen of '12345') {
      const t = table(mode, side, scen, moteur)
      for (const s of t.S) if (s.loc === 'map' && t.estPontDetruit(s.id)) {
        n++; expect(pontsDe(s.hex), s.hex).not.toHaveLength(0)
        // le marqueur est posé du côté du pont qu'il désigne
        const a = (t.rotationDe(s) + 270) % 360, v = Math.atan2(s.dy, s.dx) * 180 / Math.PI, d = Math.abs(a - v + 720) % 360
        if (s.dx || s.dy) expect(Math.min(d, 360 - d), `${s.hex} ${s.dx},${s.dy}`).toBeLessThanOrEqual(45)
        if (attendu[s.hex] !== undefined && mode === '2p') expect(a, s.hex).toBe(attendu[s.hex])
      }
    }
    expect(n).toBeGreaterThan(0)
  })
  it('la flèche suit le point visé, le clic droit passe au pont suivant, l’annulation la rend', () => {
    const t = table('2p', 'G', '2', null), s = t.S.find(q => q.loc === 'map' && t.estPontDetruit(q.id) && q.hex === '1707')
    const vers = a => (t.rotationDe(s) + 270) % 360 === a
    t.deplacer(s.id, '0811'); const [x, y] = t.center('0811')
    t.viserPont(s.id, x + 20, y - 30); expect(vers(NE)).toBe(true)
    t.pontSuivant(s.id); expect(vers(W)).toBe(true)
    t.annuler(); expect(s.hex).toBe('1707'); expect(vers(W)).toBe(true)
  })
})
