import { describe, it, expect } from 'vitest'
import J from '../src/data/jetons.json'
import VAL from '../src/data/valeurs-pions.json'
import { Situation } from '../src/moteur/regles/situation.js'
import * as R from '../src/moteur/regles/combat.js'
import { vois } from '../src/moteur/regles/terrain.js'

let n = 0
const etat = { jour: 18, ip: { A: new Set(), G: new Set() }, barrages: new Set(), detruits: new Set(), villes: {}, ponts: {}, traverses: new Set(), xxx: false }
const u = (sd, hex, f = 3, t = 'i', plus = {}) => ({ id: 'c' + n++, sd, hex, f, t, mv: t === 'i' ? 3 : 5, q: '', pas: 2, sel: n, co: sd === 'A' ? 'V' : 'XLVII', dv: 'x', un: 'x', disp: false, sup: 0, oof: false, ...plus })
const combat = (att, def, plus = {}) => ({ sd: 'A', att, def, hex: def[0].hex, tacA: [], tacD: [], jour: 18, ip: false, voisin: false, ...plus })
const sit = c => new Situation([...c.att, ...c.def], etat)

describe('jetons de combat', () => {
  it('les 60 jetons ont deux faces lisibles', () => {
    expect(Object.keys(J)).toHaveLength(60)
    const c = combat([u('A', '1614')], [u('G', '1613')])
    for (let i = 1; i <= 60; i++) { expect(() => R.faceRetenue(i, sit(c), c, 3), 'jeton ' + i).not.toThrow(); for (const f of J[i]) expect(f).toMatch(/^[^|]+\|([ADGU]-?\d)( D-?\d)?(\|P)?$/) }
  })
  it('compte les touches selon le rapport de forces', () => {
    const c = combat([u('A', '1614', 6)], [u('G', '1613', 2)]) // 3 contre 1
    expect(R.rapport(sit(c), c)).toEqual([6, 2])
    expect(R.touches([3], sit(c), c)).toMatchObject({ A: 0, D: 1 })
    expect(R.touches([9], sit(c), c)).toMatchObject({ A: 0, D: 0, faces: { 9: null } })
    expect(R.touches([6, 4], sit(c), c)).toMatchObject({ A: 2, D: 2 })
  })
  it('préfère la face P quand les deux s’appliquent', () => {
    const c = combat([u('A', '1614', 6)], [u('G', '1613', 1)], { tacA: ['Airpower'] })
    expect(R.faceRetenue(2, sit(c), c, 3)).toBe(1)   // attaque alliée au recto, aviation P au verso
    expect(R.faceRetenue(16, sit(c), { ...c, tacA: ['Engineers'] }, 3)).toBe(0) // ≥ 6 : P au recto
  })
  it('tire au moins les pas du défenseur, et ajoute tactiques, élite et grosses unités', () => {
    const c = combat([u('A', '1614', 6, 'c', { q: 'e', pas: 3 }), u('A', '1614', -2)], [u('G', '1613')], { tacA: ['Airpower'] })
    expect(R.tirage(c)).toEqual({ min: 2, max: 4 })
    expect(R.tirage(combat([u('A', '1614')], [u('G', '1613', 5, 'i', { pas: 4 })]))).toEqual({ min: 4, max: 4 })
  })
})
describe('pertes, retraites et avances', () => {
  it('un abri retire une touche, une pile isolée ne rend pas les coups', () => {
    const c = combat([u('A', '1614')], [u('G', '1613')], { ip: true }); expect(R.touchesNettes({ A: 2, D: 2 }, c)).toEqual({ A: 2, D: 1 })
    const i = combat([u('A', '1614')], [u('G', '1613', 3, 'i', { sup: 3 })]); expect(R.touchesNettes({ A: 2, D: 2 }, i)).toEqual({ A: 0, D: 2 })
  })
  it('la pile alliée recule vers un hex libre de contrôle', () => {
    const d = u('A', '1614'), c = { ...combat([u('G', '1613')], [d]), sd: 'G' }, r = R.retraiteAlliee(sit(c), [d], null, true)
    expect(vois('1614')).toContain(r.hex); expect(vois('1613')).not.toContain(r.hex); expect(r.cout).toBe(0)
  })
  it('répartit les pas perdus et retient la pile la plus nombreuse', () => {
    const x = u('A', '1614', 3, 'i', { sel: 5 }), y = u('A', '1614', 3, 'i', { sel: 9 }), z = u('A', '1713', 3, 'i', { sel: 30 })
    expect(R.perteAlliee([x, y, z], {}, {}).id).toBe(y.id)
    expect(R.perteAlliee([x, y, z], { [y.id]: 1 }, { 1614: 1 }).id).toBe(z.id)
  })
})
describe('valeurs des pions', () => {
  it('chaque pion a une force, un type et un mouvement', () => { for (const [k, v] of Object.entries(VAL)) { expect(Math.abs(v[0]), k).toBeGreaterThan(0); expect('imacr').toContain(v[1]) } })
})
