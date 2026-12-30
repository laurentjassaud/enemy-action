import { describe, it, expect } from 'vitest'
import { creerTable } from '../src/moteur/table.js'
import { creerSoloAllemand } from '../src/moteur/soloAllemand.js'
import { creerSoloAllie } from '../src/moteur/soloAllie.js'

describe.each([['2p', 'G', null], ['solo', 'G', creerSoloAllemand], ['solo', 'A', creerSoloAllie]])('réserve (%s %s)', (mode, side, moteur) => {
  const table = () => {
    const t = creerTable({ mode, side, scen: '4' }, null); t.demarrer(moteur)
    Object.assign(t.PH, { day: 17, ph: 4, over: null }); t.suivant()
    return { t, arrivees: t.S.filter(s => s.loc === 'res' && s.day === 18) }
  }
  it('les unités arrivées du calendrier attendent le lendemain', () => {
    const { t, arrivees } = table()
    expect(t.PH.day).toBe(18); expect(arrivees.length).toBeGreaterThan(0)
    expect(arrivees.every(t.vientDArriver)).toBe(true)
    t.PH.day = 19; expect(arrivees.some(t.vientDArriver)).toBe(false)
  })
  it('une unité tout juste déployée peut revenir en réserve, pas à l’impulsion suivante', () => {
    const { t, arrivees: [s] } = table(); t.PH.day = 19
    t.deployer(s.id, '1010'); t.deplacer(s.id, '1011'); expect(t.peutReplacer(s.id)).toBe(true)
    expect(t.replacer(s.id)).toBe(true); expect(s.loc).toBe('res'); expect(t.undo).toHaveLength(0)
    t.deployer(s.id, '1010'); t.PH.imp++
    expect(t.replacer(s.id)).toBe(false); expect(s.loc).toBe('map')
  })
  it('un pion déjà sur la carte n’est pas concerné', () => {
    const { t } = table(); expect(t.peutReplacer(t.S.find(s => s.loc === 'map').id)).toBe(false)
  })
})
