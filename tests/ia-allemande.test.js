// Règles Allied Solo appliquées par l'IA allemande.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { creerTable } from '../src/moteur/table.js'
import { creerSoloAllie } from '../src/moteur/soloAllie.js'
import { fixerAlea } from '../src/lib/hasard.js'
import { fleches, hvG, loinDuBord } from '../src/moteur/regles/carteAllemande.js'
import * as T from '../src/moteur/regles/terrain.js'

let t
const de = (...l) => { let i = 0; fixerAlea(() => (l[Math.min(i++, l.length - 1)] - 1) / 10 + 0.05) }   // valeurs du d10, puis la dernière
const fm = s => t.byId[s.id].fm, img = s => t.byId[s.id].img
const G = f => t.S.filter(s => !t.byId[s.id].mk && fm(s)?.sd === 'G' && (!f || f(s)))
const A = () => t.S.filter(s => !t.byId[s.id].mk && fm(s)?.sd === 'A')
const poser = (s, hex) => Object.assign(s, { loc: 'map', hex, moved: false, disp: false, sup: 0 })
const marque = (i, h) => t.S.some(s => s.loc === 'map' && s.hex === h && img(s) === i)
/** Vide la carte de ses unités, puis ouvre l'activation des pions donnés. */
const vider = () => t.S.forEach(s => { if (!t.byId[s.id].mk && s.loc === 'map') s.loc = 'off' })
const activer = (l, stage, plus = {}) => Object.assign(t.PH, { ph: 3, imp: t.impSide(1) === 'G' ? 1 : 2, gi: { cmd: 35, sup: null, i: 0, skip: {}, st: 'act', A: { u: l.map(s => s.id), stage, ar: [], co: [], obj: {}, att: {}, chk: {}, stay: {}, dep: {}, fait: {}, disp: [], ...plus } } })

beforeEach(() => { t = creerTable({ mode: 'solo', side: 'A', scen: '4' }, null); t.demarrer(creerSoloAllie) })
afterEach(() => fixerAlea())

describe('IA allemande', () => {
  it('chaque flèche désigne un hex voisin de la carte', () => {
    for (const h of T.TOUS) for (const armee of [5, 6, 7]) for (const d of fleches(h, armee, new Set())) if (d) expect(T.DIRS).toContain(d)
  })
  it('laisse un détachement dans l’hex de tenue qu’elle vide, dès le 17 (15.1)', () => {
    t.PH.day = 18; const avant = G(s => s.loc === 'map').map(s => [s.id, s.hex]); t.PH.gi = null
    const l = G(s => s.loc === 'map' && fm(s).co === 'XLVII'); activer(l, 2)
    while (t.PH.gi.A?.stage === 2) t.GS.actions.continuer()
    const vides = avant.filter(([id, h]) => l.some(s => s.id === id && s.hex !== h) && !t.S.some(s => s.loc === 'map' && s.hex === h && !t.byId[s.id].mk)).map(x => x[1])
    expect(vides.length).toBeGreaterThan(0)
    for (const h of vides) expect(marque('German_Detachment.png', h)).toBe(hvG(h) > 0 && loinDuBord(h))
  })
  it('déploie toute la réserve OKW à sa première carte (9.81)', () => {
    t.PH.day = 20; const l = G(s => fm(s).co === 'OKW'); expect(l.length).toBe(8); l.forEach(s => { s.loc = 'res' })
    Object.assign(t.PH, { ph: 3, imp: t.impSide(1) === 'G' ? 1 : 2, gi: { cmd: 54, sup: null, i: 0, skip: {}, st: 'cmd', r: { ok: 1, U: [l[0].id] } } })
    t.GS.actions.continuer(); expect(t.PH.gi.A.u).toHaveLength(8)
    t.GS.actions.toutJouer(); expect(t.PH.gi.st).toBe('done')
    expect(l.filter(s => s.loc === 'map').length).toBeGreaterThan(0)
  })
  it('ne remplace pas un pas qui ferait dépasser 6 pas dans l’hex (10.4)', () => {
    const l = G(s => s.loc === 'map' && t.byId[s.id].stn?.[0] === 4), [a, b] = l; expect(b).toBeTruthy(); poser(b, a.hex); a.lv = 1; b.lv = 1
    for (const s of G(s => s.loc === 'map' && s.hex === a.hex && s !== a && s !== b)) s.loc = 'off'
    const n = t.DATA.cards.find(c => c.side === 'G' && c.act.t === 'corps' && c.act.co[0] === fm(a).co && c.as.cmd.some(x => x.k === 'rp')).n
    t.PH.day = 21; Object.assign(t.PH, { ph: 3, imp: t.impSide(1) === 'G' ? 1 : 2, gi: { cmd: n, sup: null, i: t.CARD[n].as.cmd.findIndex(x => x.k === 'rp'), skip: {}, st: 'cmd', r: { ok: 1, R: [] } } })
    t.GS.actions.continuer(); expect([a.lv, b.lv]).toEqual([1, 1])
  })
  it('libère la réserve OKW quand une unité allemande est à la Meuse (9.8)', () => {
    t.PH.day = 19; poser(G(s => s.loc === 'map')[0], T.TOUS.find(h => T.bordeMeuse(h) && !A().some(s => s.loc === 'map' && s.hex === h)))
    t.PH.ph = 0; t.enterPhase(); expect(t.PH.okw).toBe(19); expect(G(s => s.loc === 'okw')).toHaveLength(0)
  })
  it('le joueur choisit pertes ou retraite, et peut revenir en arrière', () => {
    vider(); de(1); t.PH.day = 19; const g = G(s => fm(s).co === 'XLVII').slice(0, 3), a = A().find(s => fm(s).co === 'VIII' && t.byId[s.id].st?.length > 1)
    g.forEach(s => poser(s, '1612')); poser(a, '1613'); a.lv = 0; activer(g, 4)
    t.GS.actions.continuer(); expect(t.PH.cbt).toMatchObject({ sens: 'G', hex: '1613', st: 'defense' })
    const avant = JSON.stringify([t.S, t.K, t.PH]); t.GS.actions.defendre([]); expect(t.PH.cbt.jetons.length).toBeGreaterThan(0)
    t.GS.actions.annulerEtape(); expect(JSON.stringify([t.S, t.K, t.PH])).toBe(avant)
    t.suivant(); expect(t.PH.log).toContain('combat en cours')
  })
  it('une carte à deux tactiques les donne toutes les deux, une carte d’armée laisse le choix (12.33)', () => {
    t.PH.day = 22; t.K.A.hand.splice(0, 9, 25, 16); const l = t.GS.tactiquesA(false)
    expect(l.find(x => x.n === 25).l).toEqual([{ lbl: 'Artillery et Airpower', nms: ['Artillery', 'Airpower'] }])
    const j = l.find(x => x.n === 16).l.map(x => x.lbl); expect(j).toContain('Tank Battalion'); expect(j).not.toContain('Corps Artillery')
    t.PH.bonus = 16; expect(t.GS.tactiquesA(false)[0].n).toBeNull(); expect(t.GS.tactiquesA(true)[0].n).not.toBeNull()
  })
})
