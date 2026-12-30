import { describe, it, expect, beforeEach } from 'vitest'
import { creerTable, verdict2J } from '../src/moteur/table.js'
import { fixerAlea } from '../src/lib/hasard.js'

// hasard reproductible
const graine = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 }
beforeEach(() => fixerAlea(graine(42)))

const partie = (scen = '1') => { const t = creerTable({ mode: '2p', side: 'G', scen }, null); t.demarrer(); return t }

describe('mise en place à deux joueurs', () => {
  it('pose tous les pions du scénario 1 et prépare les paquets du 16', () => {
    const t = partie('1')
    expect(t.S.length).toBe(t.SCN.pieces.length)
    expect(t.PH).toMatchObject({ day: 16, ph: -1, vp: t.SCN.vp0 })
    const cartes = t => ['deck', 'avail', 'future', 'okw', 'hand', 'disP', 'disS'].reduce((n, k) => n + t[k].length, 0)
    expect(cartes(t.K.G)).toBe(t.DATA.cards.filter(c => c.side === 'G').length)
    expect(cartes(t.K.A)).toBe(t.DATA.cards.filter(c => c.side === 'A').length)
    expect(t.K.G.deck.length).toBeGreaterThan(0)
  })
  it('commence Crisis at the Meuse après l’interdiction alliée du 22', () => {
    const t = partie('5')
    expect(t.PH).toMatchObject({ day: 22, ph: 3, interd: true })
    expect(t.K.G.hand.length).toBe(5)
    expect(t.impSide(1)).toBe('A')
  })
})

describe('séquence de jeu', () => {
  it('enchaîne les phases puis les impulsions du 16 (règle 4.11)', () => {
    const t = partie('2')
    const suite = []
    for (let i = 0; i < 8; i++) { suite.push(t.PH.ph + t.joueurActif()); t.suivant() }
    expect(suite).toEqual(['-1G', '-1A', '0G', '0A', '1G', '1A', '2G', '2A'])
    expect(t.PH.ph).toBe(3)
    expect([1, 2, 3, 4, 5].map(t.impSide)).toEqual(['G', 'G', 'G', 'A', 'G'])
    t.suivant(); expect(t.PH.imp).toBe(1); expect(t.K.side).toBe('G'); expect(t.K.hide).toBe(true)
  })
  it('tire les deux mains au début de la préparation des cartes', () => {
    const t = partie('1'); for (let i = 0; i < 3; i++) t.suivant()
    expect(t.PH.ph).toBe(0); expect(t.K.G.hand.length + t.K.A.hand.length).toBe(0)
    t.suivant()
    expect(t.PH.ph).toBe(1); expect(t.K.G.hand.length).toBe(7); expect(t.K.A.hand.length).toBe(t.handLim('A', 16))
    expect(t.K).toMatchObject({ side: 'G', hide: true })
    t.suivant(); expect(t.PH.ph).toBe(1); expect(t.K).toMatchObject({ side: 'A', hide: true })
  })
  it('complète la main allemande après une carte jouée', () => {
    const t = partie('1'); for (let i = 0; i < 4; i++) t.suivant()
    t.K.hide = false; t.jouerCarte(t.K.G.hand[0], 0, 0)
    expect(t.completerMain()).toHaveLength(1); expect(t.K.G.hand.length).toBe(7)
  })
  it('remet les jetons dans la tasse quand un jeton bleu sort', () => {
    const t = partie('1')
    let n = 0
    while (!t.C.aside.length || !t.CH[t.C.cur.at(-1)?.n]?.blue) {
      const k = t.piocherJeton(); if (k == null) break
      if (!t.CH[k].blue && t.C.cur.length >= 3) t.finCombat()
      if (++n > 200) break
    }
    expect(t.C.cup.length + t.C.cur.length + t.C.aside.length).toBe(t.DATA.chits.length)
  })
  it('déplace un pion puis annule le déplacement', () => {
    const t = partie('1'), s = t.S.find(q => q.loc === 'map' && !t.byId[q.id].mk), avant = s.hex
    expect(t.deplacer(s.id, '0101')).toBe(true)
    expect(s).toMatchObject({ hex: '0101', moved: true })
    t.annuler(); expect(s).toMatchObject({ hex: avant, moved: false })
  })
})

describe('victoire (chapitre 15)', () => {
  it('scénario 1 : 8 PV ou plus pour l’Allemand', () => {
    expect(verdict2J('1', 16, 8, {}).txt).toBe('Victoire tactique allemande')
    expect(verdict2J('1', 16, 7, {}).txt).toBe('Victoire tactique alliée')
  })
  it('scénario 2 : pas de décision avant le 18', () => {
    expect(verdict2J('2', 17, 40, {}).end).toBe(false)
    expect(verdict2J('2', 18, 20, {}).txt).toBe('Victoire tactique allemande')
  })
  it('scénario 5 : 35 PV arrêtent la partie', () => {
    expect(verdict2J('5', 23, 35, {}).end).toBe(true)
    expect(verdict2J('5', 23, 15, {}).end).toBe(false)
    expect(verdict2J('5', 24, 15, {}).txt).toBe('Victoire opérationnelle alliée')
  })
})
