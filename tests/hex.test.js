import { describe, it, expect } from 'vitest'
import { centre, hexEn, distance, voisins } from '../src/lib/hex.js'

const G = { X0: 2442, Y0: -4.5, W: 102.25, H: 88.5 }

describe('géométrie des hex', () => {
  it('retrouve l’hex à partir de son centre', () => {
    for (const h of ['0101', '0207', '1106', '2505', '3012', '0506']) {
      const [x, y] = centre(G, h)
      expect(hexEn(G, x, y)).toBe(h)
      expect(hexEn(G, x + 20, y - 15)).toBe(h)
    }
  })
  it('compte les distances en hex', () => {
    expect(distance('1106', '1106')).toBe(0)
    for (const v of voisins('1106')) expect(distance('1106', v)).toBe(1)
    expect(distance('1106', '1108')).toBe(2)
    expect(distance('1106', '1406')).toBe(3)
  })
  it('donne six voisins à un hex intérieur, chacun réciproque', () => {
    const v = voisins('1210')
    expect(v).toHaveLength(6)
    for (const h of v) expect(voisins(h)).toContain('1210')
  })
})
