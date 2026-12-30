// Parties simulées : l'IA alliée joue seule ses impulsions, un joueur au hasard mène l'Allemand.
import { expect } from 'vitest'
import { creerTable } from '../../src/moteur/table.js'
import { creerSoloAllemand } from '../../src/moteur/soloAllemand.js'
import { fixerAlea, hasard } from '../../src/lib/hasard.js'
import { pas } from '../../src/moteur/regles/situation.js'

export const graine = n => () => { n = (n + 0x6D2B79F5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const un = l => l[Math.floor(hasard() * l.length)]

/** Règles qui doivent rester vraies après chaque étape. */
export function controler(t, quand) {
  const s = t.GS.ia.photo()
  for (const sd of ['A', 'G']) for (const [h, l] of s.occ(sd)) {
    expect(s.pile(sd === 'A' ? 'G' : 'A', h), `${quand} : ${h} partagé`).toEqual([])
    expect(l.length <= 3 && pas(l) <= 6, `${quand} : pile de ${l.length} unités, ${pas(l)} pas en ${h}`).toBe(true)
  }
  const jetons = [...t.C.cup, ...t.C.aside, ...t.C.cur.map(c => c.n)]
  expect(new Set(jetons).size, quand).toBe(60)
}
export function decider(t) {
  const a = t.GS.actions, b = t.PH.cbt
  for (let i = 0; i < 40 && t.GS.combatEnCours(); i++) {
    if (b.st === 'tactique') { const x = un([null, ...t.GS.tactiquesG()]); a.defendre(x ? { carte: x.n, tactique: x.l[0] } : {}); continue }
    if (t.PH.cbt.st === 'plus') { a.tirerEnPlus(Math.floor(hasard() * 4)); continue }
    const o = t.GS.optionsG(), l = [...o.pas.map(id => () => a.perdrePas(id)), ...o.reculs.map(r => () => a.reculer(r.hex)), ...(o.disperser ? [() => a.disperserAttaquants()] : [])]
    expect(l.length, `${b.sens} ${b.st} reste ${o.reste}`).toBeGreaterThan(0); un(l)()
  }
  expect(t.GS.combatEnCours()).toBe(false)
}
function impulsionAllemande(t, stat) {
  const a = t.GS.actions, s = t.GS.ia.photo()
  for (const u of s.u.filter(u => u.sd === 'G' && hasard() < 0.35)) {   // quelques mouvements
    const x = t.GS.ia.photo(), v = x.u.find(q => q.id === u.id), l = [...x.atteint(v).keys()].filter(h => x.place(v, h)); if (l.length) t.deplacer(u.id, un(l))
  }
  for (let i = 0; i < 4; i++) {
    const l = t.GS.attaquables(); if (!l.length) break
    const c = un(l), ids = c.att.slice(0, 4), tac = hasard() < 0.5 ? t.GS.tactiquesG().slice(0, 1).map(x => ({ carte: x.n, nm: x.l[0] })) : []
    a.attaquer({ hex: c.hex, ids, tactiques: tac }); decider(t); stat.G++; controler(t, `attaque allemande de ${c.hex}`)
    const b = t.PH.cbt; if (b.avance) for (const id of ids) { const x = t.GS.ia.photo(), v = x.u.find(q => q.id === id); if (v && x.place(v, c.hex)) t.deplacer(id, c.hex) }
  }
  a.changerCV(12); const garder = t.K.G.deck.length ? 3 : 0; while (t.K.G.hand.length > garder) t.defausserDeMain(t.K.G.hand[0]); t.PH.np = 1
}
export function jouer(scen, g, jours, faible = false) {
  fixerAlea(graine(g)); const t = creerTable({ mode: 'solo', side: 'G', scen }, null); t.demarrer(creerSoloAllemand)
  // Allemand affaibli et cartes Action d'attaque seulement : les Alliés ont de quoi attaquer
  if (faible) { t.K.X.deck = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13]; t.K.X.dis = []; t.K.X.off = [] }
  if (faible) for (const s of t.S) { const p = t.byId[s.id]; if (p.fm?.sd === 'G' && p.st) { s.lv = p.st.length - 1; if (s.loc === 'map' && hasard() < 0.4) s.loc = 'elim' } }
  const stat = { G: 0, A: 0, imp: 0 }, fin = t.PH.day + jours, journal = []
  for (let i = 0; i < 400 && t.PH.day < fin && !t.PH.end; i++) {
    if (t.PH.pend) { t.GS.actions.defausser(t.GS.defaussables()[0]); continue }
    if (t.PH.ph === 3 && t.impSide(t.PH.imp) === 'A') {
      stat.imp++
      for (let k = 0; k < 200; k++) {
        if (t.GS.combatEnCours()) { stat.A++; decider(t); controler(t, 'attaque alliée') } else if (t.GS.attendEvenement()) t.GS.actions.evenementApplique()
        else if (t.GS.peutContinuer()) { k % 2 ? t.GS.actions.toutJouer() : t.GS.actions.continuer(); controler(t, `scén. ${scen}, le ${t.PH.day}, impulsion ${t.PH.imp}`) } else break
      }
      expect(t.PH.ai.st).toBe('done')
    } else if (t.PH.ph === 3) impulsionAllemande(t, stat)
    journal.push(...[...t.PH.alog].reverse()); t.PH.alog = []; t.suivant()
  }
  return { t, stat, journal }
}

