// ======== IA allemande du solo allié ========
// Elle joue seule les activations allemandes, les attaques, la défense, le ravitaillement et les détachements
// d'après les règles Allied Solo. Elle s'arrête quand une décision revient au joueur allié (tactique, jetons, pertes, retraite).
import { distance, doubles } from '../lib/hex.js'
import { d10 } from '../lib/hasard.js'
import * as T from './regles/terrain.js'
import * as R from './regles/combat.js'
import { hvG, fleches, loinDuBord } from './regles/carteAllemande.js'
import { creerPhoto, SUPS } from './regles/photo.js'
import { force, pas, meca } from './regles/situation.js'
import { METHODES, concernee, gardien, trajet, trier, departage, menace } from './regles/mouvementAllemand.js'

const { HEX, TOUS, vois } = T
const IP_A = 'Improved_Position_Allied.png', IP_G = 'Improved_Position_German.png', BARRAGE = 'Roadblock.png', DETACH = 'German_Detachment.png', DEPOT = 'Fuel_Yes.png'
export const ETATS_RAV = ['ravitaillée', 'ravitaillement faible', 'non ravitaillée', 'isolée']
const PLURIEL = { occupe: 'occupent', reste: 'restent', suit: 'suivent', avance: 'avancent', recule: 'reculent', va: 'vont', rejoint: 'rejoignent', poursuit: 'poursuivent' }
const accorder = (txt, n) => n < 2 ? txt : txt.replace(/^\S+/, v => PLURIEL[v] || v)
const parSel = (a, b) => a.sel - b.sel || (a.id < b.id ? -1 : 1)
const est = h => -doubles(h)[0]
const NORD_SUD = h => Math.min(T.rang(h) - 1, 26 - T.rang(h))
/** Sorties de carte que perd le ravitaillement allié quand un bourg passe à l'Allemand (13.14). */
const COUPES = [[['0109', '0212'], ['0109']], [['2505'], ['2603']], [['2508'], ['2608', '2606', '2605']], [['2612'], ['2612']]]

/** @param o outils du moteur : {log, dice, short, sansDetachements, objectif, armee, tactiques, drawT, matches, atteintObjectif, decide, marg, fmtR} */
export function creerIaAllemande(table, o) {
  const { S, K, PH, C, CARD, DATA, byId, lvOf } = table
  const { log, short } = o
  const piece = id => S.find(q => q.id === id), nom = id => short(piece(id)), surCarte = s => s.loc === 'map'
  const noms = l => l.map(u => nom(u.id ?? u)).join(' et ')
  const haut = () => Math.max(...S.map(q => q.o)) + 1
  const mk = (img, h) => S.find(q => surCarte(q) && q.hex === h && byId[q.id].img === img)
  const A_ = () => PH.gi?.A

  // ---------- photo de la table ----------
  const { unite, photo } = creerPhoto(table, (e, us) => {
    const v = h => e.villes[h] || T.proprietaireInitial(h), A = A_()
    if (A?.pe) for (const u of us) if (A.u.includes(u.id)) u.libre = true   // Peiper le 17, 150e brigade le 18 (8.14)
    return { as: true, xxx: !!PH.meuse || PH.day >= 26, coupes: new Set(COUPES.filter(([b]) => b.some(h => v(h) === 'G')).flatMap(x => x[1])) }
  })
  const valeurPV = h => HEX[h].pv || (table.SC === '1' && T.estVille(h) && T.proprietaireInitial(h) === 'A' ? 1 : 0)
  const pv = (n, txt) => { table.changerPV(n); log(`${txt} : ${n > 0 ? '+' : '−'}${Math.abs(n)} PV allemand${Math.abs(n) > 1 ? 's' : ''}.`) }
  const elimines = () => S.filter(s => s.loc === 'elim' && !byId[s.id].mk && byId[s.id].fm?.sd === 'A').length >> 1
  /** Retient les propriétaires des bourgs et des ponts, et tient les PV à jour (14.1, 14.2, 17.1). */
  const synchro = () => {
    const neuf = !PH.villes; if (neuf) PH.villes = {}
    PH.ponts = PH.ponts || {}
    let s = photo()
    for (const h of s.e.detach) if (s.pile('A', h).length || s.pile('G', h).length) retirerMk(DETACH, h)
    if (neuf) {   // partie déjà commencée : bourgs derrière les lignes allemandes
      for (const h of TOUS) if (T.estVille(h) && (s.ville(h) === 'G' || (s.vide(h) && s.joint('G', h) && !s.joint('A', h)))) PH.villes[h] = 'G'
    } else for (const h of TOUS) if (T.estVille(h)) {
      const avant = PH.villes[h] || T.proprietaireInitial(h), ap = s.ville(h); if (avant === ap) continue
      PH.villes[h] = ap; retirerMk(ap === 'G' ? 'Control_Allied.png' : 'Control_German.png', h)
      const n = valeurPV(h); if (n) pv(ap === 'G' ? n : -n, `${o.hn(h)} passe ${ap === 'G' ? 'à l’Allemand' : 'aux Alliés'}`)
    }
    for (const c of T.PONTS) {
      const a = c.slice(0, 4), b = c.slice(4)
      for (const [x, y] of [[a, b], [b, a]]) for (const sd of ['A', 'G']) { const e = sd === 'A' ? 'G' : 'A'; if (s.pile(sd, x).length && s.pontDe(a, b) !== sd && !s.pile(e, y).length) PH.ponts[c] = sd }
    }
    if (!PH.meuse && s.u.some(u => u.sd === 'G' && (T.bordeMeuse(u.hex) || T.ouestMeuse(u.hex)))) { PH.meuse = true; log('Une unité allemande atteint la Meuse : le XXX Corps est libre (10.7).') }
    const el = elimines(); if (PH.elimA == null) PH.elimA = el; else if (el !== PH.elimA) { pv(el - PH.elimA, 'Unités alliées éliminées, 1 PV pour deux'); PH.elimA = el }
    s = photo()
    if (PH.day >= 18) {   // Alliés sur le Westwall (17.1)
      const l = PH.wwA || [], garde = []
      for (const h of l) if (s.pile('G', h).length) pv(5, `Le Westwall est repris en ${h}`); else garde.push(h)
      for (const h of s.occ('A').keys()) if (HEX[h].ww && !garde.includes(h) && s.ravitaille('A', h)) { garde.push(h); pv(-5, `Une unité alliée tient le Westwall en ${h}`) }
      if (garde.join() !== l.join()) PH.wwA = garde
    }
    return s
  }

  // ---------- gestes sur la table ----------
  function retirerMk(img, h) { const m = mk(img, h); if (m) Object.assign(m, { loc: 'pool', moved: false }); return !!m }
  const poserMk = (img, h) => { const m = S.find(q => q.loc === 'pool' && byId[q.id].img === img); if (m) Object.assign(m, { loc: 'map', hex: h, dx: 0, dy: 0, moved: false, o: haut() }); else log(`Plus de marqueur disponible pour ${h}.`); return !!m }
  const trace = (id, l) => { (PH.trace = PH.trace || []).push({ id, l }) }
  const occupe = h => S.some(q => surCarte(q) && q.hex === h && !byId[q.id].mk)
  /** L'unité entre dans un hex : détachement, dépôt, bourg, von der Heydte, objectif d'armée. */
  const arrivee = (id, h) => {
    retirerMk(DETACH, h)
    if (retirerMk(DEPOT, h)) { let d = Math.max(20, PH.day + 1); while ((PH.depot || []).includes(d)) d++; PH.depot = [...(PH.depot || []), d]; log(`Dépôt de carburant pris en ${h} : placé sur le ${d} (13.52).`) }
    if (T.estVille(h)) {
      retirerMk('Control_Allied.png', h)
      if ((PH.villes?.[h] || T.proprietaireInitial(h)) === 'A') { PH.villes = { ...PH.villes, [h]: 'G' }; const n = valeurPV(h); if (n) pv(n, `${nom(id)} prend ${o.hn(h)}`); else log(`${nom(id)} prend le bourg en ${h}.`) }
    }
    const v = S.find(q => surCarte(q) && q.hex === h && q.id !== id && byId[q.id].fm?.un === 'VDH'); if (v) { v.loc = 'off'; pv(1, `${nom(id)} rejoint von der Heydte en ${h}`) }
    o.atteintObjectif(piece(id), h)
  }
  const quitter = h => { if (occupe(h)) return false; retirerMk(IP_G, h); return true }
  /** Déplace une unité allemande le long d'un trajet ; elle laisse un détachement dans les hex à valeur de tenue qu'elle vide (15.1). */
  const bouger = (id, l) => {
    const s = piece(id); PH.trav = PH.trav || []
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i]
      if (T.estRiviere(a, b)) { const k = T.cote(a, b); if (!PH.trav.includes(k)) PH.trav.push(k); if (T.estPont(a, b)) PH.ponts = { ...PH.ponts, [k]: 'G' } }
      Object.assign(s, { hex: b, dx: 0, dy: 0, place: null, o: haut() })
      if (quitter(a) && detachPossible(a) && !mk(DETACH, a)) poserMk(DETACH, a)
      arrivee(id, b)
    }
    s.moved = true; trace(id, l)
  }
  const detachPossible = h => PH.day >= 17 && !o.sansDetachements && hvG(h) > 0 && loinDuBord(h)
  const deployer = (id, h) => { Object.assign(piece(id), { loc: 'map', hex: h, dx: 0, dy: 0, moved: false, place: null, o: haut(), disp: false, sup: 0 }); trace(id, [h]); arrivee(id, h); if (A_()) A_().dep[id] = 1 }
  /** Perte d'un pas ; renvoie vrai si l'unité est éliminée. */
  const perdrePas = id => {
    const s = piece(id), h = s.hex
    if (lvOf(s) + 1 < (byId[id].st?.length || 1)) { s.lv = lvOf(s) + 1; return false }
    Object.assign(s, { loc: 'elim', disp: false, sup: 0, oof: false, moved: false })
    if (!occupe(h)) { retirerMk(IP_G, h); retirerMk(IP_A, h) }
    return true
  }
  const disperser = ids => ids.forEach(id => { if (surCarte(piece(id))) piece(id).disp = true })
  const lancer = (lbl, f) => { const r = d10(); o.dice(r, lbl, f(r)); return r }

  // ---------- activation : contexte ----------
  const infanterie = u => u.t === 'i' || (PH.day >= 23 && u.t === 'm') || (!!PH.a7 && T.armeeAllemande(u.co) === 7)
  const armeeDe = u => u.co === 'OKW' ? +o.objectif(piece(u.id)).armee || 0 : T.armeeAllemande(u.co)
  const objectif = u => o.objectif(piece(u.id))
  const reservesActives = () => A_().u.map(piece).filter(q => q.loc === 'res' && !q.oof).map(q => unite(q)).sort(parSel)
  const contexte = s => {
    const A = A_(), gardes = new Map()
    return { infanterie, objectif: u => objectif(u).hex ? objectif(u) : null, armee: armeeDe, detachements: PH.day >= 17 && !o.sansDetachements, meuse: !!PH.meuse, infiltre: !!A.infil,
      sorties: [...T.sorties('A').filter(T.ouestMeuse), ...(PH.exits || [])], reserves: reservesActives(), corps: u => PH.cob?.[u.co] === 'on' ? o.corps(u.co) : null,
      restants: s.u.filter(u => A.u.includes(u.id) && !A.fait[u.id] && !u.oof && !u.disp), gardien: (s, u) => { if (!gardes.has(u.id)) gardes.set(u.id, gardien(s, u)); return gardes.get(u.id) } }
  }

  // ---------- étape 3 : mouvement (9.2) ----------
  const pasMouvement = () => {
    const A = A_(); A.m = A.m || 0; A.vu = A.vu || {}
    const s = synchro(), ctx = contexte(s), opt = { sansDetachements: o.sansDetachements, a7: u => !!PH.a7 && T.armeeAllemande(u.co) === 7 }
    for (; A.m < METHODES.length; A.m++) {
      const [k, sens, f] = METHODES[A.m]
      for (const u of ctx.restants.filter(u => u.mv && !A.vu[k + u.id] && concernee(k, u, s, ctx, opt)).sort((a, b) => sens * parSel(a, b))) {
        A.vu[k + u.id] = 1; const r = f(s, u, ctx); if (!r) continue
        PH.trace = []; A.fait[u.id] = 1; const t = k === 'corps' ? 'objectif de corps, 9.23' : k === 'rav' ? '9.25' : `méthode ${r.num || k}`
        if (r.reste) { A.stay[u.id] = true; log(`${nom(u.id)} ${r.txt} (${t}).`); return true }
        const n = nom(u.id); if (r.l.length > 1) bouger(u.id, r.l)
        if (r.infiltre) { A.infil = 1; for (const q of ctx.restants) if (q.hex === u.hex && q.id !== u.id) { A.fait[q.id] = 1; A.stay[q.id] = true } }
        if (r.sort) { const p = piece(u.id); p.loc = 'off'; quitter(p.hex); pv(Math.abs(u.f) * (meca(u) ? 2 : 1), `${n} ${r.txt}`) } else log(`${n} ${r.txt} : ${u.hex} → ${r.l.at(-1)} (${t}).`)
        return true
      }
    }
    return false
  }

  // ---------- réserves : formation sans unité sur la carte (9.42) ----------
  const placerFormation = () => {
    PH.trace = []; let n = 0
    for (const u of reservesActives()) {
      const s = photo(), okw = u.co === 'OKW', G = s.u.filter(q => q.sd === 'G' && !q.sup && (okw || T.armeeAllemande(q.co) === T.armeeAllemande(u.co)))
      const A = s.u.filter(q => q.sd === 'A' && q.sup < 3), villes = TOUS.filter(h => T.estVille(h) && s.ville(h) === 'A'), tetes = s.tetes('G', true)
      const l = TOUS.filter(h => tetes.has(h) && vois(h).length === 6 && s.place(u, h) && G.some(q => distance(q.hex, h) <= 3) && !A.some(q => distance(q.hex, h) < 3) && !villes.some(v => distance(v, h) < 3))
      const corps = s.u.filter(q => q.sd === 'G' && q.co === u.co).map(q => q.hex), b = objectif(u).hex, dm = h => Math.min(...MEUSE.map(m => distance(m, h)))
      const tete = okw && G.length ? trier(G, q => [dm(q.hex)])[0].hex : null, dv = h => s.pile('G', h).some(q => q.dv === u.dv) ? 0 : 1
      const h = trier(l, h => [dv(h), corps.length ? Math.min(...corps.map(c => distance(c, h))) : 0, tete ? distance(tete, h) : b ? distance(b, h) : 0, T.rang(h)])[0]
      if (h) { deployer(u.id, h); n++; log(`${nom(u.id)} arrive en ${h} (9.42).`) } else log(`${nom(u.id)} : aucun hex ne convient, elle reste en réserve (9.42).`)
    }
    return n
  }
  // ---------- étape 4 : réserves sur les détachements (15.4) ----------
  const relever = () => {
    if (o.sansDetachements || PH.day < 18) return 0
    PH.trace = []; let n = 0
    for (const u of reservesActives().filter(u => u.f > 0 && (PH.day >= 21 || u.t === 'i')).sort((a, b) => parSel(b, a))) {
      const s = photo(), G = s.u.filter(q => q.sd === 'G'), arm = armeeDe(u), act = s.u.filter(q => A_().u.includes(q.id)), b = objectif(u).hex
      const armeeHex = h => { const d = Math.min(99, ...G.map(q => distance(q.hex, h))); return G.some(q => distance(q.hex, h) === d && (armeeDe(q) === arm)) }
      const l = [...s.e.detach].filter(h => s.vide(h) && !vois(h).some(v => s.pile('G', v).some(q => q.f > 0)) && s.ravitaille('G', h) && armeeHex(h) && menace(s, h))
      const h = trier(l, h => [-hvG(h), Math.min(99, ...act.map(q => distance(q.hex, h))), b ? -distance(b, h) : 0, h])[0]; if (!h) continue
      deployer(u.id, h); n++; log(`${nom(u.id)} remplace le détachement en ${h} (15.4).`)
    }
    return n
  }

  // ---------- étape 5 : attaques (9.5) ----------
  const peutAttaquer = u => !u.disp && u.sup < 2 && !u.oof
  const deplacable = (s, v) => !s.pile('A', v).length && !s.e.barrages.has(v) && !(T.estVille(v) && s.ville(v) === 'A')
  /** Place des réserves autour de la cible, une à une (12.21) ; renvoie les couples [id, hex]. */
  const placerReserves = (s, l, x) => {
    const out = []
    for (const u of l) {
      const b = objectif(u).hex, hs = vois(x).filter(v => deplacable(s, v) && s.place(u, v) && s.ravitaille('G', v, true)); if (!hs.length) continue
      const h = trier(hs, v => [s.avec({ ...u }, v).encercle(x) ? 0 : 1, T.estRiviere(v, x) ? 1 : 0, s.pile('G', v).length, b ? distance(v, b) : 0, v])[0]
      s = s.avec({ ...u, sup: 0 }, h); out.push([u.id, h])
    }
    return { s, l: out }
  }
  const soutien = () => { const n = PH.gi?.sup; return n == null ? [] : o.tactiques(n, PH.day).T }
  const aPortee = h => TOUS.some(w => HEX[w].ww && distance(w, h) <= (DATA.cal[PH.day]?.far || 0))
  /** La tactique apporte-t-elle autre chose qu'un jeton de plus ? (12.31) */
  const utile = (t, s, att, x) => {
    const hexs = att.map(u => u.hex)
    if (t === 'Press the Attack') return false
    if (t === 'Fixed Artillery') return aPortee(x)
    if (t === 'Infantry Infiltration') return att.some(u => u.t === 'i' || u.t === 'm') && !R.flanc(hexs, x) && !(T.estVille(x) && new Set(hexs).size > 1)
    if (t === 'Reinforce Battle') return !!renfort(s, att.map(u => u.id), x, 'G')
    return true
  }
  const aAttaque = i => !!A_()?.att[i]
  /** Pile qui peut rejoindre le combat par Reinforce Battle : celle de l'unité au plus petit numéro. */
  const renfort = (s, deja, x, sens) => {
    const l = s.u.filter(u => u.sd === 'G' && !deja.includes(u.id) && peutAttaquer(u) && u.mv && !piece(u.id).moved && !aAttaque(u.id) && !A_()?.dep[u.id] && !(sens === 'A' && u.hex === x)).sort(parSel), max = force(s.pile('G', x))
    for (const u of l) {
      if (sens === 'A' ? !s.peutAller(u, x) : !s.procheUnite(u, x)) continue
      let y = s; const mv = [], f = []
      for (const q of s.pile('G', u.hex).filter(q => l.includes(q)).sort(parSel)) {
        if (sens === 'A') { if (y.peutAller(q, x) && force([...f, q]) <= max && !(f.length && y.zoc('A').has(x))) { mv.push([q.id, y.chemin(q, x)]); f.push(q); y = y.avec(q, x) } continue }
        const ici = distance(q.hex, x) === 1, m = y.atteint(q), pr = v => y.pile('G', v).some(z => z.id !== q.id) ? 1 : 0, riv = v => T.estRiviere(v, x) ? 1 : 0
        const v = trier([...(ici ? [q.hex] : []), ...vois(x).filter(v => m.has(v) && y.place(q, v))], v => [pr(v), riv(v), v === q.hex ? 0 : 1, v])[0]; if (!v) continue
        mv.push([q.id, v === q.hex ? null : y.chemin(q, v)]); y = y.avec(q, v)
      }
      if (mv.length) return mv
    }
    return null
  }
  /** Rapport de situation d'une attaque possible (9.5). */
  const evaluer = (s, x) => {
    const A = A_(), G = s.u.filter(u => A.u.includes(u.id) && !A.att[u.id] && peutAttaquer(u) && distance(u.hex, x) === 1)
    const AC = soutien().includes('Assault Coordination') ? s.u.filter(u => u.sd === 'G' && !A.u.includes(u.id) && !A.att[u.id] && peutAttaquer(u) && distance(u.hex, x) === 1) : []
    const r = placerReserves(s, reservesActives(), x), att = [...G, ...AC, ...r.l.map(([i]) => r.s.u.find(u => u.id === i))], D = s.pile('A', x), hex = HEX[x]
    let d = force(D) * (T.estCite(x) ? 2 : 1); if (hex.t === 'F') d++; if (hex.t === 'C') d--; if (s.e.ip.A.has(x)) d++
    if (vois(x).some(v => s.pile('A', v).some(u => !u.sup))) d++; if (D.some(u => u.disp || u.sup === 1 || u.sup === 2)) d--; d = Math.max(1, d)
    const F = R.forceAttaque(att, x), eG = att.some(u => u.q === 'e'), eA = D.some(u => u.q === 'e'), bl = l => l.some(u => u.t === 'a' || u.t === 'c')
    const c = { ratio: F / d, F, d, iso: D.every(u => u.sup >= 3), allLow: att.every(u => u.sup === 1), hexes: new Set(att.map(u => u.hex)).size, onlyArm: bl(D) && !bl(att), town: T.estVille(x), o: { eld: eA && !eG, vp: !!hex.pv },
      dm: (PH.day === 16 ? 1 : 0) + (eG && !eA ? 1 : 0) + (A.big ? 1 : 0) + (soutien().some(t => utile(t, s, att, x)) ? 1 : 0) }
    return { x, c, G, AC, reserves: r.l }
  }
  /** Teste la prochaine unité de tête ; renvoie faux quand il n'y en a plus. */
  const pasAttaque = () => {
    const A = A_(), s = synchro(); A.menes = A.menes || {}
    const u = s.u.filter(u => A.u.includes(u.id) && !A.att[u.id] && !A.menes[u.id] && u.pas >= 2 && peutAttaquer(u) && vois(u.hex).some(v => s.pile('A', v).length && !A.chk[v])).sort(parSel)[0]; if (!u) return false
    A.menes[u.id] = 1; PH.trace = []; const b = objectif(u).hex
    const e = trier(vois(u.hex).filter(v => s.pile('A', v).length && !A.chk[v]).map(x => evaluer(s, x)), e => [-e.c.ratio, HEX[e.x].pv ? 0 : 1, b ? distance(e.x, b) : 0])[0], { x, c } = e
    A.chk[x] = 1; const dec = o.decide(c); let va = dec.k === 'go', txt = dec.t
    if (dec.k === 'roll') { const r = d10(), m = o.marg(c, r); va = m[0]; txt = m[1]; o.dice(r, `Test d’attaque de ${nom(u.id)} sur ${x} (${o.fmtR(c.ratio)}${c.dm ? `, dé −${c.dm}` : ''})`, va ? 'attaque' : 'annulée') }
    if (!va) { log(`${nom(u.id)} n’attaque pas ${x} à ${o.fmtR(c.ratio)} : ${txt}.`); return true }
    attaquer(e, u); return true
  }

  // ---------- combat ----------
  const contexteCombat = b => {
    const s = photo(), U = ids => s.u.filter(u => ids.includes(u.id)), ami = b.sens === 'A' ? 'G' : 'A'
    const voisin = vois(b.hex).some(v => s.pile(ami, v).some(u => !u.disp && !u.sup) && !(PH.cibles || []).includes(v))
    return [s, { sd: b.sens, att: U(b.att), def: U(b.def), hex: b.hex, tacA: b.tacA, tacD: b.tacD, jour: PH.day, ip: s.e.ip[ami].has(b.hex), voisin, as: true }]
  }
  const viderPlateau = () => { if (C.cur.length) table.finCombat() }
  const jeton = b => { if (!C.cup.length) return null; const n = table.piocherJeton(); b.jetons.push(n); return n }
  const note = (b, m) => { b.notes.push(m); log(m) }
  const sur = ids => photo().u.filter(u => ids.includes(u.id))
  const defenseurs = b => sur(b.def)
  const surEmpile = (sd, l) => { if (!l.length) return false; const p = photo().pile(sd, l[0].hex); return p.length > 3 || pas(p) > 6 }
  const nomTac = (t, h) => t === 'Fixed Artillery' && !aPortee(h) ? 'Fixed Artillery (hors de portée)' : t
  const neufCombat = (sens, hex, att) => {
    viderPlateau(); const recul = (PH.recul || []).filter(i => surCarte(piece(i)) && piece(i).hex === hex)
    return { sens, hex, att: [...att], def: photo().pile(sens === 'A' ? 'G' : 'A', hex).filter(u => !recul.includes(u.id)).map(u => u.id), recul, tacA: [], tacD: [], jetons: [], st: '', rec: 0, chemin: [], perduU: {}, perduH: {}, pris: 0, fixes: {}, notes: [] }
  }
  const tirerCarte = b => { const r = o.drawT(); if (!r) return null; b.carte = r.n; return r.n }

  function attaquer({ x, c, G, AC, reserves }, u) {
    const A = A_(), gi = PH.gi
    for (const [i, h] of reserves) { deployer(i, h); log(`${nom(i)} sort de la réserve en ${h} pour l’attaque (12.21).`) }
    const b = neufCombat('G', x, [...G, ...AC].map(q => q.id).concat(reserves.map(r => r[0]))); for (const q of AC) b.fixes[q.id] = 1
    note(b, `${nom(u.id)} mène l’attaque de ${o.hn(x)} à ${o.fmtR(c.ratio)} : ${noms(b.att)}.`)
    if (A.big) b.tacA.push('Artillery')
    if (sur(b.att).some(q => !q.sup)) {
      const [s, cx] = contexteCombat(b), [f, d] = R.rapport(s, cx)
      if (f >= 9 * d && R.tirage(cx).max >= 7) note(b, 'Attaque écrasante : ni carte de tactique ni bonus du soutien (12.36).')
      else {
        const n = tirerCarte(b), l = n == null ? [] : o.tactiques(n, PH.day).T; if (n != null) note(b, `Carte allemande ${n} : ${l.join(' et ') || 'aucune tactique'}.`)
        for (const t of l) tactiqueAttaque(b, t)
        const bonus = soutien().filter(t => !b.tacA.includes(nomTac(t, x)) && utile(t, photo(), sur(b.att), x))
        if (bonus.length) { note(b, `Soutien ${gi.sup} : ${bonus.join(' et ')}, puis la carte est défaussée (12.31).`); K.G.dis.push(gi.sup); gi.sup = null; for (const t of bonus) tactiqueAttaque(b, t) }
      }
    }
    for (const i of b.att) A.att[i] = 1
    const s = photo(); for (const h of new Set(b.att.map(i => piece(i).hex))) if (s.e.ip.G.has(h) && s.pile('G', h).every(q => b.att.includes(q.id))) retirerMk(IP_G, h)
    b.st = 'defense'; PH.cbt = b
  }
  function tactiqueAttaque(b, t) {
    const x = b.hex; b.tacA.push(nomTac(t, x))
    if (t === 'Combat Engineers') retirerMk(IP_A, x)
    if (t === 'Assault Coordination') for (const u of photo().u) if (u.sd === 'G' && distance(u.hex, x) === 1 && peutAttaquer(u) && !aAttaque(u.id) && !b.att.includes(u.id)) { b.att.push(u.id); b.fixes[u.id] = 1; note(b, `Assault Coordination : ${nom(u.id)} se joint à l’attaque.`) }
    if (t === 'Reinforce Battle') for (const [i, l] of renfort(photo(), b.att, x, 'G') || []) { if (l) bouger(i, l); b.att.push(i); b.fixes[i] = 1; note(b, `Reinforce Battle : ${nom(i)} se joint à l’attaque.`) }
  }
  /** Joue les tactiques du joueur ; une carte peut en porter deux, `carte` est nul pour le bonus d'armée. */
  const jouerCartes = (b, l) => l.flatMap(({ carte, nms }) => {
    if (carte != null) { const P = K.A, i = P.hand.indexOf(carte); if (i < 0) return []; P.hand.splice(i, 1); (CARD[carte].prim ? P.disP : P.disS).push(carte); note(b, `Vous jouez la carte ${carte} : ${nms.join(' et ')}.`) } else note(b, `Bonus d’activation d’armée : ${nms.join(' et ')} (12.34).`)
    return nms
  })
  const eliminer = (b, ids) => { for (const i of ids) if (surCarte(piece(i))) { while (!perdrePas(i)); note(b, `${nom(i)}, déjà en retraite, est éliminée (12.74).`) } }

  /** Le joueur a joué ses tactiques de défense : l'Allemand tire son maximum de jetons (12.4). */
  const defendre = (tactiques = []) => {
    const b = PH.cbt; if (!b || b.st !== 'defense') return
    b.tacD = jouerCartes(b, tactiques); b.def = photo().pile('A', b.hex).filter(u => !b.recul.includes(u.id)).map(u => u.id)
    if (b.tacD.some(t => /Engineers/.test(t)) && !b.tacA.includes('Combat Engineers') && !T.estVille(b.hex) && !photo().e.ip.A.has(b.hex)) poserMk(IP_A, b.hex)
    if (!b.def.length) { note(b, `${b.hex} est abandonné : pas de combat.`); eliminer(b, b.recul); finAttaque(b); return }
    const [s, c] = contexteCombat(b), { max } = R.tirage(c); while (b.jetons.length < max) if (jeton(b) == null) break
    b.max = max; compter(b); note(b, `${b.jetons.length} jeton(s) : ${b.net.D} touche(s) sur vous, ${b.net.A} sur l’Allemand${c.ip || T.estVille(b.hex) ? ' (abri compris)' : ''}.`)
    if (c.ip && b.brut.D > 0) retirerMk(IP_A, b.hex)
    b.limRec = c.def.some(u => u.disp || u.sup >= 3) ? 1 : 2; b.capa = pas(c.def) + (R.retraites(s, c.def).length ? b.limRec : 0)
    b.reste = b.net.D; b.st = 'pertesA'; suite()
  }
  const compter = b => { const [s, c] = contexteCombat(b), t = R.touches(b.jetons, s, c); b.faces = t.faces; b.brut = { A: t.A, D: t.D }; b.net = R.touchesNettes(t, c); return [s, c] }

  /** Choix du joueur pour la touche suivante : unités pouvant perdre un pas, hex de retraite, dispersion. */
  const optionsA = () => {
    const b = PH.cbt; if (!b || b.st !== 'pertesA') return null
    if (b.sens === 'G') {
      const s = photo(), l = defenseurs(b), neuf = l.filter(u => !b.perduU[u.id])
      const rec = b.rec >= b.limRec ? [] : R.retraitesPermises(R.retraites(s, l, b.rec ? b.hex : null, b.reste > 1), pas(l))
      return { reste: b.reste, pas: rec.length && b.rec && surEmpile('A', l) ? [] : (neuf.length ? neuf : l).map(u => u.id), reculs: b.exces ? [] : rec, exces: !!b.exces }
    }
    const l = sur(b.att), neuf = l.filter(u => !b.perduU[u.id]), src = neuf.length ? neuf : l, hx = src.filter(u => !b.perduH[u.hex])
    return { reste: b.reste, pas: (hx.length ? hx : src).map(u => u.id), reculs: [], disperser: b.pris >= 1 && b.pris < 3 && !b.disp }
  }
  function suite() {
    const b = PH.cbt
    if (b.sens === 'G') {
      const l = defenseurs(b); if (b.reste > 0 && l.length) return
      if (b.rec && surEmpile('A', l)) { b.exces = 1; b.reste = 1; return }
      if (b.rec === 2 && l.length) { disperser(l.map(u => u.id)); note(b, 'Deux hex de recul : vos unités sont dispersées.') }
      finAttaque(b)
    } else if (b.reste <= 0 || !sur(b.att).length) finAttaqueAlliee(b)
  }
  const perdre = id => {
    const b = PH.cbt; if (!optionsA()?.pas.includes(id)) return
    const h = piece(id).hex, mort = perdrePas(id); b.reste--; b.perduU[id] = 1; if (b.sens === 'A') { b.perduH[h] = 1; b.pris++ }
    note(b, `${nom(id)} ${mort ? 'est éliminée' : 'perd un pas'}.`); suite()
  }
  const reculer = vers => {
    const b = PH.cbt, r = optionsA()?.reculs.find(x => x.hex === vers); if (!r) return
    const l = defenseurs(b), de = l[0].hex; if (!b.chemin.length) b.chemin.push(b.hex); b.chemin.push(vers)
    for (const u of l) Object.assign(piece(u.id), { hex: vers, dx: 0, dy: 0, o: haut() })
    if (!occupe(de)) retirerMk(IP_A, de)
    if (r.cout) { const u = [...l].sort((x, y) => y.pas - x.pas)[0], mort = perdrePas(u.id); note(b, `Retraite sous contrôle allemand : ${nom(u.id)} ${mort ? 'est éliminée' : 'perd un pas'} (12.7).`) }
    b.rec++; b.reste--; note(b, `Vos unités reculent en ${vers}.`); suite()
  }
  const disperserAttaquants = () => { const b = PH.cbt; if (!optionsA()?.disperser) return; const n = Math.min(b.reste, 3 - b.pris); b.disp = 1; b.pris += n; b.reste -= n; disperser(b.att); note(b, `Vos attaquants se dispersent : ${n} touche(s) absorbée(s).`); suite() }

  const clore = (b, sd) => {   // piles déjà en retraite, cibles de l'impulsion (12.74)
    if (b.recul.length && (b.rec || !defenseurs(b).length)) eliminer(b, b.recul)
    PH.cibles = [...new Set([...(PH.cibles || []), b.rec ? b.chemin.at(-1) : b.hex])]; if (b.rec) PH.recul = [...(PH.recul || []), ...defenseurs(b).map(u => u.id)]
    if (sd === 'A') PH.ontAttaque = [...(PH.ontAttaque || []), ...b.att]
  }
  /** Pertes des attaquants allemands (12.53), réduites des touches alliées restées sans effet (12.54), puis avance. */
  function finAttaque(b) {
    clore(b, 'G'); let n = b.net?.A || 0
    if (n && !defenseurs(b).length) { const trop = Math.max(0, b.net.D - b.capa); if (trop) { n = Math.max(0, n - trop); note(b, `Défenseurs éliminés, ${trop} touche(s) de trop : autant de moins sur l’Allemand (12.54).`) } }
    let abs = 0; const pU = {}, pH = {}, perte = () => { const u = R.perteAllemande(sur(b.att), pU, pH), mort = (pU[u.id] = 1, pH[u.hex] = 1, perdrePas(u.id)); note(b, `${nom(u.id)} ${mort ? 'est éliminée' : 'perd un pas'}.`) }
    for (let i = 1; i <= n; i++) {
      const l = sur(b.att); if (!l.length) break
      if (abs > 0) { abs--; continue }
      if (i === 1 || b.disp) { perte(); continue }
      const p = pas(l), lim = Math.max(p, hvG(b.hex))
      if (i < 4 && p > 1 && lancer(`${i}e touche sur l’attaquant allemand, 1–${lim}`, r => r <= lim ? 'perte d’un pas' : 'dispersion') <= lim) { perte(); continue }
      b.disp = 1; abs = 1; disperser(l.map(u => u.id)); note(b, 'Les attaquants allemands sont dispersés.')
    }
    synchro(); if (!photo().pile('A', b.hex).length && !b.disp) avancer(b)
    b.st = 'fini'; viderPlateau()
  }
  /** Dé maximal qui fait avancer (12.83) : 10 = automatique, 0 = non. */
  const chance = (s, u, de, vers, nb) => {
    const d = T.dirDe(de, vers), b = objectif(u).hex, pres = !!b && distance(vers, b) < distance(de, b)
    if (fleches(de, armeeDe(u), s.e.detruits).includes(d) || (T.estRiviere(de, vers) && pres) || HEX[vers].pv || retablit(s, u, vers)) return [10, 6, 0][nb] ?? 0
    return T.estVille(vers) || pres ? [7, 3, 0][nb] ?? 0 : 0
  }
  /** L'avance rend-elle le ravitaillement à une unité allemande qui ne l'a plus ? */
  const retablit = (s, u, h) => { const l = s.u.filter(q => q.sd === 'G' && !s.ravitaille('G', q.hex)); if (!l.length) return false; const x = s.avec(u, h); return l.some(q => x.ravitaille('G', q.id === u.id ? h : q.hex)) }
  const peutAvancer = (s, u, vers, av) => {
    const k = T.cote(u.hex, vers); if (!s.place(u, vers) || s.e.barrages.has(vers) || ((s.gue(u.hex, vers) || (T.estRiviere(u.hex, vers) && s.zoc('A').has(vers))) && av.includes(k))) return false
    if (gardien(s, u)([u.hex, vers]) >= 0) return false
    return !(PH.day >= 22 && s.avec(u, vers).encercle(vers, 'G') && hvG(vers) < 4 && !retablit(s, u, vers))
  }
  function avancer(b) {
    const deux = b.rec === 2 || !defenseurs(b).length, av = [], nb = {}; PH.trace = []
    const tenter = (u, s, v, lbl) => {
      const ch = chance(s, u, u.hex, v, nb[v] || 0); if (!ch) return false
      if (ch < 10 && lancer(`${lbl} de ${nom(u.id)} en ${v}, 1–${ch}`, x => x <= ch ? 'avance' : 'reste sur place') > ch) return false
      if (T.estRiviere(u.hex, v)) av.push(T.cote(u.hex, v)); bouger(u.id, [u.hex, v]); nb[v] = (nb[v] || 0) + 1; return true
    }
    for (const id of sur(b.att).filter(u => u.f > 0 && !b.fixes[u.id] && !u.oof && !u.disp).sort(parSel).map(u => u.id)) {
      const s = photo(), u = s.u.find(q => q.id === id), de = u.hex; if (!peutAvancer(s, u, b.hex, av) || !tenter(u, s, b.hex, 'Avance')) continue
      note(b, `${nom(id)} avance en ${b.hex}.`); if (!deux || !meca(u) || s.gue(de, b.hex) || s.pres(b.hex, s.e.barrages, true)) continue
      const s2 = photo(), u2 = s2.u.find(q => q.id === id), z = s2.zoc('A'), suivi = b.rec === 2 ? b.chemin[1] : null
      const ok = v => v && v !== de && !s2.pile('A', v).length && (v === suivi || (!(z.has(b.hex) && z.has(v)) && !s2.gue(b.hex, v) && !(HEX[v].t === 'F' && !s2.route(b.hex, v)))) && peutAvancer(s2, u2, v, av)
      const fl = fleches(b.hex, armeeDe(u2), s2.e.detruits).map(d => d && T.versDir(b.hex, d)), l = trier(fl.filter(ok), v => [s2.pile('G', v).length, fl.indexOf(v)])
      const v = l[0] || (ok(suivi) ? suivi : null); if (v && tenter(u2, s2, v, 'Second hex d’avance')) { nb[b.hex]--; note(b, `${nom(id)} poursuit en ${v}.`) }
    }
    synchro()
  }

  // ---------- attaque du joueur : défense allemande ----------
  const attaquables = () => {
    const s = photo(); return [...s.occ('G').keys()].filter(h => !(PH.cibles || []).includes(h) || (PH.recul || []).some(i => piece(i).hex === h))
      .map(h => ({ hex: h, def: s.pile('G', h).map(u => u.id), att: s.u.filter(u => u.sd === 'A' && distance(u.hex, h) === 1 && !u.disp && u.sup < 2 && !(PH.ontAttaque || []).includes(u.id)).map(u => u.id) })).filter(x => x.att.length).sort((a, b) => a.hex < b.hex ? -1 : 1)
  }
  const declarerAttaque = ({ hex, ids, tactiques = [] }) => {
    synchro(); PH.trace = []; const b = PH.cbt = neufCombat('A', hex, ids); b.tacA = jouerCartes(b, tactiques)
    if (!b.def.length) { eliminer(b, b.recul); b.st = 'fini'; return }
    log(`Vous attaquez ${hex}${b.tacA.length ? ' avec ' + b.tacA.join(', ') : ''}.`)
    if (b.tacA.some(t => /Engineers/.test(t))) retirerMk(IP_G, hex)
    const s = photo(); for (const x of new Set(ids.map(i => piece(i).hex))) if (s.e.ip.A.has(x) && s.pile('A', x).every(q => ids.includes(q.id))) retirerMk(IP_A, x)
    const d = defenseurs(b); if (d.some(u => !u.sup) && !d.some(u => u.un === 'VDH')) carteDefense(b)
    const [, c] = contexteCombat(b), t = R.tirage(c); b.min = t.min; b.max = t.max; for (let i = 0; i < t.min; i++) jeton(b)
    compter(b); b.st = 'plus'; if (t.max <= b.jetons.length) resoudre()
  }
  /** Carte allemande de défense : défenseur non détecté (12.22), sinon tactique (12.23). */
  function carteDefense(b) {
    const n = tirerCarte(b); if (n == null) { note(b, 'Plus aucune carte allemande.'); return }
    const s = photo(), l = defenseurs(b), h = b.hex
    if (l.some(u => o.matches(CARD[n].act, byId[u.id].fm)) && pas(l) < 4 && s.ravitaille('G', h, true)) {
      const r = o.reserveDefense(n, l.map(u => piece(u.id))).map(q => unite(q)).find(u => !u.oof && s.place(u, h))
      if (r) { deployer(r.id, h); b.def.push(r.id); note(b, `Carte allemande ${n} : défenseur non détecté, ${nom(r.id)} rejoint ${h} (12.22).`); return }
    }
    if (l.every(u => u.disp)) { note(b, `Carte allemande ${n} : défenseurs dispersés, pas de tactique.`); return }
    b.tacD = o.tactiques(n, PH.day).T.map(t => nomTac(t, h)); note(b, `Carte allemande ${n} : ${b.tacD.join(' et ') || 'aucune tactique'}.`)
    if (b.tacD.includes('Combat Engineers') && !b.tacA.some(t => /Engineers/.test(t)) && !T.estVille(h) && !s.e.ip.G.has(h)) poserMk(IP_G, h)
    if (b.tacD.includes('Reinforce Battle')) for (const [i, ch] of renfort(s, b.def, h, 'A') || []) { bouger(i, ch); piece(i).moved = false; b.def.push(i); note(b, `Reinforce Battle : ${nom(i)} rejoint ${h}.`) }
  }
  const tirerEnPlus = k => { const b = PH.cbt; if (!b || b.st !== 'plus') return; for (let i = 0; i < Math.min(k, b.max - b.min); i++) jeton(b); resoudre() }
  function pertePas(b, pq) { const l = defenseurs(b); if (!l.length) return; const u = R.perteAllemande(l, b.perduU, {}), mort = perdrePas(u.id); b.perduU[u.id] = 1; note(b, `${nom(u.id)} ${mort ? 'est éliminée' : 'perd un pas'}${pq ? ` (${pq})` : ''}.`) }
  function reculAllemand(b, encore) {
    const s = photo(), l = defenseurs(b); if (!l.length || l.some(u => u.un === 'VDH')) return false
    const de = l[0].hex, fl = fleches(de, armeeDe(l[0]), s.e.detruits).filter(Boolean), org = b.rec ? b.hex : null
    const r = R.retraiteAllemande(s, l, org, encore, fl) || (encore ? R.retraiteAllemande(s, l, org, false, fl) : null); if (!r) return false
    if (!b.chemin.length) b.chemin.push(b.hex); b.chemin.push(r.hex)
    for (const u of l) { Object.assign(piece(u.id), { hex: r.hex, dx: 0, dy: 0, o: haut() }); trace(u.id, [de, r.hex]); arrivee(u.id, r.hex) }
    quitter(de); b.rec++; note(b, `${noms(l)} ${accorder('recule', l.length)} en ${r.hex}.`); if (r.cout) pertePas(b, 'retraite sous contrôle allié')
    return true
  }
  const sansZoc = (s, l, b) => { const u = R.perteAllemande(l, b.perduU, {}), p = byId[u.id], k = lvOf(piece(u.id)) + 1, x = p.us?.[k] ? l.map(q => q.id === u.id ? { ...q, f: p.us[k][0] * (p.us[k][1] ? -1 : 1), pas: q.pas - 1 } : q) : l.filter(q => q.id !== u.id); return s.exerce(l, l[0].hex, 'G') && !s.exerce(x, l[0].hex, 'G') }
  function resoudre() {
    const b = PH.cbt, [, c] = compter(b), n = b.net; note(b, `${b.jetons.length} jeton(s) : ${n.D} touche(s) sur l’Allemand, ${n.A} sur vous.`)
    if (c.ip && b.brut.D > 0) retirerMk(IP_G, b.hex)
    const lim = c.def.some(u => u.disp || u.sup >= 3) ? 1 : 2
    for (let r = n.D; r > 0; r--) {   // priorités A à D (12.52)
      const s = photo(), l = defenseurs(b); if (!l.length) break
      if (b.rec >= lim) { pertePas(b); continue }
      if (b.rec && surEmpile('G', l)) { if (!reculAllemand(b, false)) pertePas(b); continue }
      let fuit = r >= pas(l) || sansZoc(s, l, b)
      if (!fuit) { const ch = R.tenueAllemande(s, l, b.att.map(i => piece(i).hex), hvG(l[0].hex), b.rec ? b.hex : null, b.rec > 0); fuit = lancer(`Test de tenue en ${l[0].hex}, chance ${ch}`, x => x <= ch ? 'tient' : 'recule') > ch }
      if (!fuit || !reculAllemand(b, r > 1 && b.rec + 1 < lim)) pertePas(b)
    }
    while (b.rec && surEmpile('G', defenseurs(b))) pertePas(b, 'empilement dépassé')
    if (b.rec === 2 && defenseurs(b).length) { disperser(defenseurs(b).map(u => u.id)); note(b, 'Deux hex de recul : la pile allemande est dispersée.') }
    clore(b, 'A'); b.reste = n.A; b.st = 'pertesA'; suite()
  }
  function finAttaqueAlliee(b) {
    b.st = 'fini'; viderPlateau(); for (const i of b.att) piece(i).moved = false   // libres d'avancer
    if (!photo().pile('G', b.hex).length) { b.avance = b.disp ? 0 : b.rec === 2 || !defenseurs(b).length ? 2 : 1; note(b, b.disp ? `${b.hex} est vide, mais vos unités dispersées n’avancent pas.` : `${b.hex} est vide : avancez vos attaquants d’un hex${b.avance === 2 ? ', deux pour les unités mécanisées' : ''} (12.8).`) }
    synchro()
  }
  const fermerCombat = () => { if (PH.cbt?.st === 'fini') PH.cbt = null }

  // ---------- étapes 6 et 7 ----------
  const retours = () => {   // 9.6
    const A = A_(); PH.trace = []; let n = 0
    for (const id of A.u.filter(i => surCarte(piece(i)) && !piece(i).moved && !A.att[i] && !A.dep[i])) {
      const s = photo(), u = s.u.find(q => q.id === id); if (!u || u.disp) continue
      if (!vois(u.hex).some(v => s.pile('A', v).length) || !s.ravitaille('G', u.hex, true) || pas(s.pile('G', u.hex)) - u.pas < (HEX[u.hex].pv ? 3 : 2)) continue
      Object.assign(piece(id), { loc: 'res', arr: piece(id).arr ?? null, place: null, sup: 0 }); n++; log(`${nom(id)} quitte ${u.hex} pour la case des réserves (9.6).`)
    }
    return n
  }
  const ameliorer = () => {   // 9.7
    if (PH.day < 20) return 0
    const A = A_(), s = photo(), hs = [...s.occ('G').keys()].filter(h => { const l = s.pile('G', h), a = l.filter(u => A.u.includes(u.id)); return a.length && a.every(u => !piece(u.id).moved && !A.att[u.id] && !A.dep[u.id]) && !T.estVille(h) && !s.e.ip.G.has(h) && !l.every(u => u.disp || u.sup >= 2) }).filter(h => poserMk(IP_G, h))
    if (hs.length) log(`Positions améliorées allemandes en ${hs.join(', ')} (9.7).`); return hs.length
  }
  /** Joue la prochaine action de l'activation. Renvoie faux quand tout est terminé. */
  const pasActivation = () => {
    const A = A_(); if (PH.cbt) { if (PH.cbt.st !== 'fini') return true; PH.cbt = null }
    A.fait = A.fait || {}; A.dep = A.dep || {}; A.stay = A.stay || {}
    if (A.only === 1) { synchro(); placerFormation(); A.only = 2; A.stage = 7; return true }
    if (A.stage === 0) { const s = synchro(); PH.trace = []; const l = [...s.e.barrages].filter(h => s.u.some(u => A.u.includes(u.id) && distance(u.hex, h) <= 1)); for (const h of l) retirerMk(BARRAGE, h); if (l.length) log(`Barrages alliés retirés en ${l.join(', ')} (9.0).`); A.stage = 1; if (l.length) return true }
    if (A.stage === 1) { A.stage = 2; if (o.verifierObjectifs(synchro())) return true }
    if (A.stage === 2) { if (pasMouvement()) return true; A.stage = 3 }
    if (A.stage === 3) { A.stage = 4; if (relever()) return true }
    if (A.stage === 4) { if (pasAttaque()) return true; A.stage = 5 }
    if (A.stage === 5) { A.stage = 6; if (retours()) return true }
    if (A.stage === 6) { A.stage = 7; if (ameliorer()) return true }
    const d = (A.disp || []).filter(i => surCarte(piece(i)) && !A.att[i]); for (const i of d) { piece(i).disp = false; retirerMk('Dispursed_German.png', piece(i).hex) }
    if (d.length) log(`Unités allemandes reconstituées : ${noms(d)} (12.9).`)
    PH.trace = []; return false
  }

  // ---------- phases ----------
  const nouvelleImpulsion = () => { synchro(); Object.assign(PH, { trav: [], cibles: [], recul: [], ontAttaque: [], cbt: null, trace: [] }) }
  /** Génération des détachements (15.5). */
  const genererDetachements = () => {
    const vue = () => { const s = photo(); s.e.detZoc = true; return s }, faits = []
    const libre = (s, h) => hvG(h) > 0 && loinDuBord(h) && s.vide(h) && !s.e.detach.has(h) && !s.e.barrages.has(h) && s.ravitaille('A', h) && s.ravitaille('G', h)
    let s = vue(); const src = trier([...new Set([...s.e.detach, ...[...s.occ('G').keys()].filter(T.estVille)])], h => [est(h), T.rang(h)])
    for (const h of src) {
      if (!s.joint('A', h) || !s.ravitaille('G', h)) continue
      const x = trier(TOUS.filter(v => distance(v, h) <= 2 && v !== h && libre(s, v) && !vois(v).some(y => s.pile('A', y).length)), v => [NORD_SUD(v), -hvG(v), est(v)])[0]
      if (x && poserMk(DETACH, x)) { faits.push(x); s = vue() }
    }
    for (const h of TOUS) if (HEX[h].ww && libre(s, h) && poserMk(DETACH, h)) faits.push(h)
    if (faits.length) log(`Détachements allemands générés en ${faits.join(', ')} (15.5).`)
    synchro()
  }
  /** Phase de ravitaillement : détachements, unités des deux camps, barrages (13.0). */
  const phaseRavitaillement = () => {
    if (PH.day < 17 || PH.ravJour === PH.day) return; PH.ravJour = PH.day; synchro()
    if (PH.day >= 18 && !o.sansDetachements) genererDetachements()
    const s = photo()
    for (const sd of PH.day >= 19 ? ['A', 'G'] : ['A']) {
      const bilan = [[], [], []], n = sd === 'A' ? 'Allied' : 'German', lbl = sd === 'A' ? 'alliées' : 'allemandes'
      for (const u of s.u.filter(u => u.sd === sd && u.un !== 'VDH')) {
        const p = piece(u.id); for (const m of SUPS.slice(1)) retirerMk(`${m}_${n}.png`, u.hex)
        if (s.ravitaille(sd, u.hex)) { p.sup = 0; continue }
        p.sup = Math.min(3, u.sup + 1); if (u.sup < 3) { bilan[p.sup - 1].push(nom(u.id)); continue }
        const seuil = u.q === 'e' ? 2 : u.q === 'v' ? 6 : 4, r = lancer(`Reddition de ${nom(u.id)}, 1–${seuil}`, x => x <= seuil ? 'perd un pas' : 'tient')
        if (r <= seuil && perdrePas(u.id)) log(`${nom(u.id)} se rend.`)
      }
      bilan.forEach((l, i) => { if (l.length) log(`Unités ${lbl} : ${l.join(', ')} — ${ETATS_RAV[i + 1]} (13.2).`) }); if (!bilan.flat().length) log(`Toutes les unités ${lbl} sont ravitaillées.`)
    }
    for (const h of s.e.barrages) if (!s.ravitaille('A', h)) { retirerMk(BARRAGE, h); log(`Barrage de ${h} sans ravitaillement allié : retiré.`) }
    synchro()
  }
  const finDeJour = () => {
    const s0 = synchro()
    if (!PH.meuse10 && s0.u.some(u => u.sd === 'G' && T.ouestMeuse(u.hex) && s0.ravitaille('G', u.hex))) { PH.meuse10 = true; pv(10, 'Une unité allemande ravitaillée tient la rive ouest de la Meuse') }
    if (!o.sansDetachements) {   // 15.3
      const s = photo(); s.e.detZoc = true
      const l = [...s.e.detach].filter(h => { if (T.estVille(h) || HEX[h].ww) return false; const x = photo(); x.e.detZoc = true; x.e.detach.delete(h); return !x.ravitaille('A', h) || !x.ravitaille('G', h) })
      for (const h of l) retirerMk(DETACH, h); if (l.length) log(`Détachements allemands retirés en ${l.join(', ')} (15.3).`)
    }
    for (const s of S) { if (s.disp) s.disp = false; if (s.oof) s.oof = false }
  }
  /** Une unité allemande peut-elle atteindre l'hex ? (9.11) */
  const aPorteeDe = (s, h) => s.u.some(u => u.sd === 'G' && distance(u.hex, h) <= u.mv + 1 && s.atteint(u).has(h))
  const ravReserve = id => { const s = photo(), q = piece(id); return q.loc === 'res' || (surCarte(q) && s.ravitaille('G', q.hex, true)) }
  const detachementsVoisins = () => { const s = photo(); return [...s.e.detach].filter(h => vois(h).some(v => s.pile('A', v).length)).sort() }

  return { photo, synchro, unite, pasActivation, defendre, optionsA, perdre, reculer, disperserAttaquants, attaquables, declarerAttaque, tirerEnPlus, fermerCombat, nouvelleImpulsion, phaseRavitaillement, finDeJour, aPorteeDe, ravReserve, detachementsVoisins, retirerMk, evaluer }
}
const MEUSE = TOUS.filter(T.bordeMeuse)
