import { describe, it, expect } from 'vitest'
import * as T from '../src/moteur/regles/terrain.js'
import { Situation } from '../src/moteur/regles/situation.js'
import { pontsDe } from '../src/lib/ponts.js'

const etat = (plus = {}) => ({ jour: 18, ip: { A: new Set(), G: new Set() }, barrages: new Set(), detruits: new Set(), villes: {}, ponts: {}, traverses: new Set(), xxx: false, ...plus })
let n = 0
const u = (sd, hex, f = 3, t = 'i', plus = {}) => ({ id: 'u' + n++, sd, hex, f, t, mv: t === 'i' ? 3 : 5, q: '', pas: 2, sel: n, co: sd === 'A' ? 'V' : 'XLVII', dv: 'x', un: 'x', disp: false, sup: 0, oof: false, ...plus })
const sit = (us, e) => new Situation(us, etat(e))

describe('terrain relevé sur la carte', () => {
  it('chaque pont relevé franchit une rivière par une route', () => {
    for (const h of T.TOUS) for (const a of pontsDe(h)) { const v = T.versDir(h, T.DIRS[a / 60]); if (v) expect(T.estPont(h, v), h + v).toBe(true) }
  })
  it('chaque flèche mène à un hex de la carte ou au bord', () => {
    const vers = T.TOUS.flatMap(h => (T.HEX[h].fl || []).filter(Boolean).map(d => [h, d]))
    expect(vers.length).toBeGreaterThan(1500)
    expect(vers.filter(([h, d]) => !T.versDir(h, d) && T.vois(h).length === 6)).toEqual([])
  })
  it('sépare les rives de la Meuse', () => {
    for (const h of ['0117', '0319', '0420', '0422', '0424', '0626', '0826', '0927', '1226', '1427']) expect(T.ouestMeuse(h) || T.bordeMeuse(h), h).toBe(true)
    expect(T.ouestMeuse('0130')).toBe(true); expect(T.ouestMeuse('1125')).toBe(false); expect(T.ouestMeuse('1814')).toBe(false); expect(T.ouestMeuse('0512')).toBe(false)
    expect(T.TOUS.filter(T.ouestMeuse).length).toBeLessThan(140)
  })
  it('les sorties de route sont des hex de bord desservis par une route', () => {
    for (const sd of ['A', 'G']) for (const h of T.sorties(sd)) { expect(T.vois(h).length, h).toBeLessThan(6); expect(T.hexRoute(h), h).toBe(true) }
  })
})

describe('situation tactique', () => {
  it('une force entre crochets ne contrôle rien, sauf en bourg ou empilée', () => {
    expect(sit([u('A', '1610', -2)]).zoc('A').size).toBe(0)
    expect(sit([u('A', '1610', -2), u('A', '1610', -2)]).zoc('A').size).toBe(6)
    expect(sit([u('A', '1814', -2)]).zoc('A').size).toBe(6)
    expect(sit([u('A', '1610', 3, 'i', { disp: true })]).zoc('A').size).toBe(0)
  })
  it('un mouvement s’arrête en ZOC et ne passe pas de ZOC à ZOC', () => {
    const a = u('A', '1614', 3, 'c'), g = u('G', '1612'), s = sit([a, g])
    expect(s.atteint(a).has('1613')).toBe(true)
    const b = { ...a, hex: '1613' }, s2 = sit([b, g]); for (const v of T.vois('1613')) if (T.vois('1612').includes(v)) expect([...s2.atteint(b)].some(([h, x]) => h === v && x.de === '1613')).toBe(false)
  })
  it('le 16 décembre, une unité alliée non mécanisée ne bouge que d’un hex', () => {
    const a = u('A', '1614'); expect(Math.max(...[...sit([a], { jour: 16 }).atteint(a).keys()].map(h => T.vois('1614').includes(h) ? 1 : 2))).toBe(1)
  })
  it('ravitaille par la route, et pas une pile encerclée', () => {
    const a = u('A', '1814'); expect(sit([a]).ravitaille('A', '1814')).toBe(true); expect(sit([a]).enCom('A', '1814')).toBe(true)
    const G = ['1813', '1815', '1714', '1914'].map(h => u('G', h)), s = sit([a, ...G])
    expect(s.encercle('1814')).toBe(true); expect(s.ravitaille('A', '1814')).toBe(false); expect(s.enCom('A', '1814')).toBe(false)
  })
  it('repère un danger d’encerclement avant qu’il se ferme', () => {
    const a = u('A', '1814'), G = ['1813', '1914'].map(h => u('G', h))
    expect(sit([a, ...G]).danger('1814')).toBe(false)
    expect(sit([a, ...G, u('G', '1616')]).danger('1814')).toBe(true)
    expect(sit([a]).danger('1814')).toBe(false)
  })
  it('mesure la brèche dans la ligne', () => {
    const vide = sit([]).largeurBreche(); expect(vide).toBeGreaterThan(5)
    // une unité tous les trois hex du nord au sud ferme la ligne
    const ligne = []; for (let r = 1; r <= 26; r += 2) for (const c of ['12']) ligne.push(u('A', String(r).padStart(2, '0') + c)); ligne.push(u('A', '2612'))
    const s = sit(ligne); expect(s.largeurBreche()).toBe(0)
    const troue = s.sans(ligne[6].id, ligne[7].id); expect(troue.largeurBreche()).toBeGreaterThan(0); expect(s.ouvreBreche(troue)).toBe(true)
  })
})
