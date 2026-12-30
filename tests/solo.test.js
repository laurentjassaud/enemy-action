import { describe, it, expect } from 'vitest'
import { creerTable } from '../src/moteur/table.js'
import { creerSoloAllemand } from '../src/moteur/soloAllemand.js'
import { creerSoloAllie } from '../src/moteur/soloAllie.js'

describe('solo allemand (German Solo)', () => {
  it('prépare les paquets alliés et les cartes Action', () => {
    const t = creerTable({ mode: 'solo', side: 'G', scen: '2' }, null); t.demarrer(creerSoloAllemand)
    expect(t.K.X.deck.length).toBeGreaterThan(0)
    expect(t.PH.day).toBe(16)
    for (let i = 0; i < 4; i++) t.suivant()
    expect(t.PH.ph).toBe(3)
    expect(t.GS.bar().phase).toContain('impulsion 1 (allemande)')
    t.GS.actions.changerCV(1)
    expect(t.PH.cv).toBe(1)
  })
})

describe('solo allié (Allied Solo)', () => {
  it('tire les cartes de mise en place et commence par l’impulsion alliée', () => {
    const t = creerTable({ mode: 'solo', side: 'A', scen: '2' }, null); t.demarrer(creerSoloAllie)
    expect(t.PH.su.length).toBeGreaterThan(0)
    expect(t.K.G.deck.length + t.K.G.dis.length).toBeGreaterThan(20)
    t.suivant()
    expect(t.PH.ph).toBe(3); expect(t.impSide(1)).toBe('A')
    t.suivant()
    expect(t.impSide(t.PH.imp)).toBe('G')
    expect(t.PH.gi.cmd).toBeTypeOf('number')
  })
  it('calcule les distances du système allemand', () => {
    const t = creerTable({ mode: 'solo', side: 'A', scen: '4' }, null); t.demarrer(creerSoloAllie)
    expect(t.GS.hd('1106', '1406')).toBe(3)
  })
})

it('solo allemand : une carte d’armée laisse le choix de la tactique (13.32)', () => {
  const t = creerTable({ mode: 'solo', side: 'G', scen: '4' }, null); t.demarrer(creerSoloAllemand)
  t.K.G.hand.splice(0, 9, 39, 46); const l = t.GS.tactiquesG()
  expect(l[0].l).toContain('Panzer Battalion'); expect(l[1].l).toEqual(['Assault Coordination'])
})
