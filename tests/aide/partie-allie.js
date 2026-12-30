// Parties simulées du solo allié : l'IA allemande joue seule, un joueur au hasard mène l'Allié.
import { expect } from 'vitest'
import { creerTable } from '../../src/moteur/table.js'
import { creerSoloAllie } from '../../src/moteur/soloAllie.js'
import { fixerAlea, hasard } from '../../src/lib/hasard.js'
import { graine, controler } from './partie-simulee.js'

const un = l => l[Math.floor(hasard() * l.length)]
const tactique = (t, defense) => { const x = un([null, ...t.GS.tactiquesA(defense)]); return x ? [{ carte: x.n, nms: un(x.l).nms }] : [] }

/** Répond au hasard aux décisions d'un combat, jusqu'à sa fin. */
export function deciderAllie(t) {
  const a = t.GS.actions
  for (let i = 0; i < 40 && t.GS.combatEnCours(); i++) {
    const b = t.PH.cbt
    if (b.st === 'defense') { a.defendre(tactique(t, true)); continue }
    if (b.st === 'plus') { a.tirerEnPlus(Math.floor(hasard() * 4)); continue }
    const o = t.GS.optionsA(), l = [...o.pas.map(id => () => a.perdrePas(id)), ...o.reculs.map(r => () => a.reculer(r.hex)), ...(o.disperser ? [() => a.disperserAttaquants()] : [])]
    expect(l.length, `${b.sens} ${b.st} reste ${o.reste}`).toBeGreaterThan(0); un(l)()
  }
  expect(t.GS.combatEnCours()).toBe(false)
}
function impulsionAlliee(t, stat) {
  const a = t.GS.actions
  for (const u of t.GS.ia.photo().u.filter(u => u.sd === 'A' && hasard() < 0.3)) {
    const x = t.GS.ia.photo(), v = x.u.find(q => q.id === u.id), l = [...x.atteint(v).keys()].filter(h => x.place(v, h)); if (l.length) t.deplacer(u.id, un(l))
  }
  for (const s of t.S.filter(s => s.loc === 'res' && t.byId[s.id].fm?.sd === 'A').slice(0, 4)) {   // renforts près d'une unité amie
    const x = t.GS.ia.photo(), u = t.GS.ia.unite(s), l = [...x.occ('A').keys()].filter(h => x.place(u, h)); if (l.length) t.deployer(s.id, un(l))
  }
  const d = t.GS.detachementsVoisins(); if (d.length) a.retirerDetachement(un(d))
  for (let i = 0; i < 3; i++) {
    const l = t.GS.attaquables(); if (!l.length) break
    const c = un(l), ids = c.att.slice(0, 4); a.declarerAttaque({ hex: c.hex, ids, tactiques: tactique(t, false) }); deciderAllie(t); stat.A++; controler(t, `attaque alliée de ${c.hex}`)
    const b = t.PH.cbt; if (b.avance) for (const id of ids) { const x = t.GS.ia.photo(), v = x.u.find(q => q.id === id); if (v && x.place(v, c.hex)) t.deplacer(id, c.hex) }
    a.finirCombat()
  }
}
export function jouerAllie(scen, g, jours, faible = false) {
  fixerAlea(graine(g)); const t = creerTable({ mode: 'solo', side: 'A', scen }, null); t.demarrer(creerSoloAllie)
  if (faible) for (const s of t.S) { const p = t.byId[s.id]; if (p.fm?.sd === 'A' && p.st) { s.lv = p.st.length - 1; if (s.loc === 'map' && hasard() < 0.3) s.loc = 'elim' } }
  const stat = { G: 0, A: 0, imp: 0 }, fin = t.PH.day + jours, journal = []
  for (let i = 0; i < 400 && t.PH.day < fin && !t.PH.end; i++) {
    if (t.PH.ph === 3 && t.impSide(t.PH.imp) === 'G' && t.PH.imp) {
      stat.imp++
      for (let k = 0; k < 300; k++) {
        const ou = `scén. ${scen}, le ${t.PH.day}, impulsion ${t.PH.imp}`
        if (t.GS.combatEnCours()) { stat.G++; deciderAllie(t); controler(t, ou + ', attaque allemande') }
        else if (t.GS.attendEvenement()) t.PH.gi.st === 'sup' ? t.GS.actions.soutienApplique() : t.GS.actions.evenementApplique()
        else if (t.GS.peutContinuer()) { k % 2 ? t.GS.actions.toutJouer() : t.GS.actions.continuer(); controler(t, ou) } else break
      }
      if (!t.PH.over) expect(t.PH.gi.st).toBe('done')
    } else if (t.PH.ph === 3 && t.PH.imp) impulsionAlliee(t, stat)
    journal.push(...[...t.PH.alog].reverse()); t.PH.alog = []; t.suivant()
  }
  return { t, stat, journal }
}
