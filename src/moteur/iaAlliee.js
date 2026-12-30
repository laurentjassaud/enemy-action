// ======== IA alliée du solo allemand ========
// Elle joue seule la carte de commandement, les cartes Action, les déplacements, les attaques et la défense alliée
// d'après les règles German Solo. Elle s'arrête quand une décision revient au joueur allemand (tactique, pertes, retraite).
import VAL from '../data/valeurs-pions.json'
import { distance } from '../lib/hex.js'
import { d10 } from '../lib/hasard.js'
import * as T from './regles/terrain.js'
import * as R from './regles/combat.js'
import { creerPhoto, SUPS } from './regles/photo.js'
import { Situation, force, pas, meca } from './regles/situation.js'

const { HEX, TOUS, vois } = T
const IP_A = 'Improved_Position_Allied.png', IP_G = 'Improved_Position_German.png', BARRAGE = 'Roadblock.png'
export const ETATS_RAV = ['ravitaillée', 'ravitaillement faible', 'non ravitaillée', 'isolée']
const ORDRE_CORPS = { III: 3, V: 5, VII: 7, VIII: 8, XII: 12, XVIII: 18, XXX: 30 }
const PLURIEL = { occupe: 'occupent', surprend: 'surprennent', prend: 'prennent', va: 'vont', avance: 'avancent', renforce: 'renforcent', rouvre: 'rouvrent', décroche: 'décrochent', recule: 'reculent', poursuit: 'poursuivent', rejoint: 'rejoignent' }
/** Accorde le verbe en tête de phrase avec le nombre d'unités. */
const accorder = (txt, n) => n < 2 ? txt : txt.replace(/^\S+/, v => PLURIEL[v] || v)
const parSel = (a, b) => a.sel - b.sel || (ORDRE_CORPS[a.co] || 99) - (ORDRE_CORPS[b.co] || 99)

/** @param o outils du moteur : {log, dice, drawA, drawX, AC, tacs, inForm, short} */
export function creerIaAlliee(table, o) {
  const { S, K, PH, C, CARD, DATA, byId, lvOf, imgOf } = table
  const { log, short } = o
  const piece = id => S.find(q => q.id === id)
  const nom = id => short(piece(id))
  const surCarte = s => s.loc === 'map'
  const mk = (img, h) => S.find(q => surCarte(q) && q.hex === h && byId[q.id].img === img)
  const haut = () => Math.max(...S.map(q => q.o)) + 1

  const { unite, photo } = creerPhoto(table, () => ({ xxx: !!PH.xxx || PH.day >= 26 }))
  /** Retient les propriétaires des bourgs et des ponts d'après les unités présentes (16.1, 16.2). */
  const synchro = () => {
    const s = photo(); PH.villes = PH.villes || {}; PH.ponts = PH.ponts || {}
    for (const u of s.u) if (T.estVille(u.hex)) PH.villes[u.hex] = u.sd
    for (const c of T.PONTS) {
      const a = c.slice(0, 4), b = c.slice(4)
      for (const [x, y] of [[a, b], [b, a]]) for (const sd of ['A', 'G']) if (s.pile(sd, x).length && s.pontDe(a, b) !== sd && !s.pile(sd === 'A' ? 'G' : 'A', y).length && !s.pile(sd === 'A' ? 'G' : 'A', x).length) PH.ponts[c] = sd
    }
    // le XXX Corps est libéré dès qu'une unité allemande borde la Meuse (11.82)
    if (!PH.xxx && s.u.some(u => u.sd === 'G' && T.bordeMeuse(u.hex))) { PH.xxx = true; log('Une unité allemande borde la Meuse : XXX Corps libéré (11.82).') }
    return photo()
  }

  // ---------- gestes sur la table ----------
  const retirerMk = (img, h) => { const m = mk(img, h); if (m) Object.assign(m, { loc: 'pool', moved: false }) }
  const poserMk = (img, h) => { const m = S.find(q => q.loc === 'pool' && byId[q.id].img === img); if (m) Object.assign(m, { loc: 'map', hex: h, dx: 0, dy: 0, moved: false, o: haut() }); else log(`Plus de marqueur disponible pour ${h}.`); return !!m }
  const trace = (id, l) => { (PH.trace = PH.trace || []).push({ id, l }) }
  const arrivee = (id, h) => {
    retirerMk(BARRAGE, h)
    if (T.estVille(h) && photo().ville(h) === 'A' && (PH.villes?.[h] || T.proprietaireInitial(h)) === 'G') {
      PH.villes = { ...PH.villes, [h]: 'A' }; const v = HEX[h].pv
      if (v) { table.changerPV(-v); log(`Les Alliés reprennent ${h} : −${v} PV allemands.`) }
    }
  }
  const quitter = h => { if (!S.some(q => surCarte(q) && q.hex === h && !byId[q.id].mk)) retirerMk(IP_A, h) }
  /** Déplace une unité alliée ; note les rivières franchies pendant l'activation (11.3). */
  const bouger = (id, h, chemin) => {
    const s = piece(id), de = s.hex; if (de === h) return
    const l = chemin || [de, h]
    PH.trav = PH.trav || []; for (let i = 1; i < l.length; i++) { const k = T.cote(l[i - 1], l[i]); if (T.estRiviere(l[i - 1], l[i])) { if (!PH.trav.includes(k)) PH.trav.push(k); if (T.estPont(l[i - 1], l[i])) PH.ponts = { ...PH.ponts, [k]: 'A' } } }
    Object.assign(s, { loc: 'map', hex: h, dx: 0, dy: 0, moved: false, place: null, o: haut() }); trace(id, l); quitter(de); arrivee(id, h)
  }
  const deployer = (id, h) => { const s = piece(id), de = surCarte(s) ? s.hex : null; Object.assign(s, { loc: 'map', hex: h, dx: 0, dy: 0, moved: false, place: null, o: haut(), disp: false, sup: 0 }); trace(id, de ? [de, h] : [h]); if (de) quitter(de); arrivee(id, h) }
  /** Perte d'un pas ; renvoie vrai si l'unité est éliminée. */
  const perdrePas = id => {
    const s = piece(id), p = byId[id], h = s.hex
    if (lvOf(s) + 1 < (p.st?.length || 1)) { s.lv = lvOf(s) + 1; return false }
    Object.assign(s, { loc: 'elim', disp: false, sup: 0, oof: false, moved: false }); quitter(h); return true
  }
  const disperser = ids => ids.forEach(id => { if (surCarte(piece(id))) piece(id).disp = true })
  const lancer = (lbl, f) => { const r = d10(), res = f(r); o.dice(r, lbl, res); return r }

  // ---------- restrictions des cartes Action (10.3) ----------
  const garde = c => ({ ligne: c.bl.some(x => /ligne/.test(x)), enc: c.bl.some(x => /encerclement/.test(x)), pv: c.bl.some(x => /PV/.test(x)) })
  /** Protéger l'hex à PV : ne pas le laisser vide face à une unité allemande proche. */
  const tientPV = (s, us) => {
    const h = us[0].hex; if (!HEX[h].pv || s.pile('A', h).some(q => !us.some(u => u.id === q.id))) return false
    return s.u.some(u => u.sd === 'G' && distance(u.hex, h) <= 2) || s.menacent(h).length > 0
  }
  /** Unités de la pile qui peuvent toutes finir dans `h`, dans les limites de la carte ; tableau vide si le mouvement est interdit. */
  const groupeVers = (s, us, h, g, opt) => {
    const la = s.pile('A', h), out = []
    for (const u of us) if (s.atteint(u, opt).has(h) && la.length + out.length < 3 && pas(la) + pas(out) + u.pas <= 6) out.push(u)
    if (!out.length || (g.pv && tientPV(s, out))) return []
    // une rivière sans pont, ou un pont vers une ZOC, ne laisse passer qu'une unité (11.3)
    const l = s.chemin(out[0], h, opt); let seul = false
    for (let i = 1; i < l.length; i++) if (T.estRiviere(l[i - 1], l[i]) && (s.gue(l[i - 1], l[i]) || s.zoc('G').has(l[i]))) seul = true
    if (seul) out.length = 1
    const apres = out.reduce((x, u) => x.avec(u, h), s)
    if (g.ligne && s.ouvreBreche(apres)) return []
    if (g.enc && s.ravitaille('A', us[0].hex) && apres.danger(h)) return []
    return out
  }
  const allerVers = (s, us, h, opt) => { for (const u of us) bouger(u.id, h, s.chemin(u, h, opt)) }

  // ---------- déploiement des réserves (9.2) ----------
  const choisirPosition = (s, u, l) => {
    const G = s.u.filter(q => q.sd === 'G'), A = s.u.filter(q => q.sd === 'A' && q.id !== u.id)
    const pres = (h, f) => A.some(q => f(q) && distance(q.hex, h) <= 3)
    const rg = h => pres(h, q => u.dv && q.dv === u.dv && q.co === u.co) ? 0 : pres(h, q => q.co === u.co) ? 1 : pres(h, q => T.armeeAlliee(q.co) === T.armeeAlliee(u.co)) ? 2 : 3
    const dg = h => Math.min(99, ...G.map(q => distance(q.hex, h)))
    return l.map(h => [rg(h), -T.hv(h), -T.col(h), dg(h), h]).sort((a, b) => { for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i]; return a[4] < b[4] ? -1 : 1 })[0]?.[4] || null
  }
  const ouverte = (s, u, h) => HEX[h].pos && s.vide(h) && s.ville(h) !== 'G' && T.zoneCorps(u.co, h)
  const tenable = (s, u, h) => { const x = s.avec(u, h); return x.ravitaille('A', h) && !x.danger(h) }
  /** Méthode A : une position vide que l'Allemand peut atteindre. */
  const methodeA = (s, u) => {
    const z = s.zoc('A')
    return choisirPosition(s, u, TOUS.filter(h => ouverte(s, u, h) && s.allemandsProches(h).length && (!z.has(h) || T.hv(h) >= 5 ||
      vois(h).every(v => { const l = s.pile('A', v); return !l.length || !s.exerce(l, v, 'A') || (!s.enCom('A', v) && s.avec(u, h).enCom('A', v)) })) && tenable(s, u, h)))
  }
  /** Méthode B : avec une unité de la division, sinon une position proche du front. */
  const methodeB = (s, u) => {
    const piles = [...s.occ('A').keys()].filter(h => u.dv && s.pile('A', h).some(q => q.dv === u.dv && q.co === u.co) && s.place(u, h) && s.enCom('A', h) && s.ravitaille('A', h) && !s.danger(h) && (u.co !== 'XXX' || T.ouestMeuse(h)))
    if (piles.length) return choisirPosition(s, u, piles)
    const arm = s.u.filter(q => q.sd === 'A' && T.armeeAlliee(q.co) === T.armeeAlliee(u.co)), G = s.u.filter(q => q.sd === 'G')
    return choisirPosition(s, u, TOUS.filter(h => ouverte(s, u, h) && arm.some(q => distance(q.hex, h) <= 3) && G.some(q => distance(q.hex, h) <= 4) && tenable(s, u, h)))
  }
  /** Premier déploiement du XXX Corps (9.61, 9.62) ; renvoie le nombre d'unités posées, ou null si le cas normal s'applique. */
  const premierXXX = us => {
    const s = photo(); if (s.u.some(u => u.co === 'XXX')) return null
    const menace = TOUS.filter(h => T.ouestMeuse(h) && s.vide(h) && s.allemandsProches(h).length)
    if (!menace.length) {
      let n = 0
      for (const u of us) { const h = DATA.xxxh[`${u.un === u.dv || !u.dv ? u.un : u.un + '.' + u.dv}.XXX`] || DATA.xxxh[(byId[u.id].name.match(/– ([^ ]+) \(/) || [])[1]]; if (h && s.pile('G', h).length === 0) { deployer(u.id, h); log(`${nom(u.id)} se déploie en ${h} (9.61).`); n++ } }
      return n
    }
    const G = s.u.filter(q => q.sd === 'G'), dg = h => Math.min(...G.map(q => distance(q.hex, h)))
    const h = menace.filter(h => HEX[h].pos && s.ville(h) !== 'G' && s.ravitaille('A', h)).sort((a, b) => T.hv(b) - T.hv(a) || dg(a) - dg(b) || T.rang(a) - T.rang(b))[0]
    if (!h) return 0
    deployer(us[0].id, h); log(`${nom(us[0].id)} se déploie en ${h}, à l’ouest de la Meuse (9.62).`); return 1
  }
  /** Déploie des réserves dans l'ordre donné ; dès le 18, redéploie aussi les unités hors contact de la formation. Renvoie le nombre de pions posés. */
  const deployerReserves = (ids, formation) => {
    synchro(); PH.trace = []
    let us = ids.map(id => unite(piece(id))), n = 0; const max = PH.day === 16 ? 1 : 99, poses = new Set()
    const x = us.filter(u => u.co === 'XXX'); if (x.length) { const k = premierXXX(x); if (k) { n += k; us = us.filter(u => piece(u.id).loc === 'res' || piece(u.id).loc === 'cal') } }
    const poser = (u, h, m) => { deployer(u.id, h); poses.add(u.id); n++; log(`${nom(u.id)} se déploie en ${h} (méthode ${m}, 9.2).`) }
    for (const u of us) { if (n >= max) break; const h = methodeA(photo(), u); if (h) poser(u, h, 'A') }
    if (PH.day >= 18) {
      for (const id of photo().u.filter(u => u.sd === 'A' && o.inForm(formation, u)).sort(parSel).map(u => u.id)) {
        if (poses.has(id)) continue
        const s = photo(), u = s.u.find(q => q.id === id); if (!u || !s.horsContact(u)) continue
        const h = methodeA(s.sans(id), u); if (h && h !== u.hex) { const de = u.hex; deployer(id, h); poses.add(id); n++; log(`${nom(id)}, hors contact, passe de ${de} à ${h} (méthode A, 9.3).`) }
      }
      for (const u of us) if (!poses.has(u.id) && !surCarte(piece(u.id))) { const h = methodeB(photo(), u); if (h) poser(u, h, 'B') }
    }
    return n
  }

  // ---------- critères d'activation (10.0) ----------
  const egare = (s, u) => !s.enCom('A', u.hex) && !T.estVille(u.hex) && !s.encercle(u.hex)
  const peutIP = (s, u) => !u.disp && u.sup < 2 && !T.estVille(u.hex) && !s.e.ip.A.has(u.hex)
  const forceDefense = (s, h) => {
    const l = s.pile('G', h), x = HEX[h]; let f = force(l) * (T.estCite(h) || x.ww ? 2 : 1)
    if (x.v === 1 && !x.pv) f++; if (x.t === 'F') f++; if (s.e.ip.G.has(h)) f++; if (x.t === 'C') f--
    if (l.every(u => u.sup === 2)) f--; if (l.every(u => u.oof)) f--; if (l.every(u => u.sup >= 3)) f -= 2
    return Math.max(1, f)
  }
  /** Premier critère qui active la formation, ou null. */
  const critere = ids => {
    const s = synchro(), us = s.u.filter(u => ids.includes(u.id)), q = u => nom(u.id)
    for (const u of us) {
      if (u.disp) return `${q(u)} est dispersée`
      if (peutIP(s, u)) return `${q(u)} peut recevoir une position améliorée`
      if (egare(s, u)) return `${q(u)} est derrière les lignes allemandes`
    }
    for (const u of us) if (!HEX[u.hex].pv && !s.encercle(u.hex) && s.danger(u.hex)) return `${q(u)} est en danger d’encerclement`
    for (const u of us) if (s.horsContact(u)) return `${q(u)} est hors contact`
    if (PH.day >= 19) for (const u of us) for (const h of s.occ('G').keys()) if (s.procheUnite(u, h)) {
      const F = R.forceAttaque(s.u.filter(v => v.sd === 'A' && !v.disp && s.procheUnite(v, h)), h); if (F >= 2 * force(s.pile('G', h))) return `${q(u)} est à 2 contre 1 face à ${h}`
    }
    return null
  }

  // ---------- étape 1 : unités derrière les lignes (10.8) ----------
  const retourLignes = id => {
    const s = synchro(), u = s.u.find(q => q.id === id), A = PH.ai.A; if (!u || u.disp || !egare(s, u)) return false
    const l = [...s.atteint(u).keys()].filter(h => s.place(u, h)), rav = s.u.filter(q => q.sd === 'A' && q.id !== id && s.ravitaille('A', q.hex)), d = h => Math.min(99, ...rav.map(q => distance(q.hex, h)))
    for (const [txt, f] of [['regagne la communication alliée en', h => s.enCom('A', h)], ['gagne le Westwall en', h => HEX[h].ww], ['se réfugie dans le bourg de', h => T.estVille(h)]]) {
      const c = l.filter(f).sort((a, b) => d(a) - d(b) || T.col(b) - T.col(a)); if (!c.length) continue
      bouger(id, c[0], s.chemin(u, c[0])); A.did[id] = 1; log(`${nom(id)} ${txt} ${c[0]} (10.8).`); return true
    }
    const r = lancer(`${nom(id)} derrière les lignes`, x => x === 1 ? 'recule d’un hex' : x <= 6 ? `rejoint les lignes : calendrier, ${x} jours plus tard` : 'reste sur place')
    A.did[id] = 1
    if (r === 1) { const h = recul(s, u, 1); if (h) bouger(id, h, [u.hex, h]) }
    else if (r <= 6) { const de = u.hex; Object.assign(piece(id), { loc: 'cal', day: PH.day + r, arr: null, sup: 0 }); quitter(de) }
    return true
  }

  // ---------- mouvements avant et arrière (10.3) ----------
  /** Un pas dans la direction de repli, sinon dans une direction voisine, en évitant les ZOC allemandes. */
  const recul = (s, u) => {
    const w = HEX[u.hex].fl?.[2]; if (!w) return null
    const m = s.atteint(u), ok = T.DIRS.filter(d => T.ecartDir(d, w) <= 1).map(d => T.versDir(u.hex, d)).filter(h => h && m.has(h) && s.place(u, h))
    return ok.sort((a, b) => (s.zoc('G').has(a) ? 1 : 0) - (s.zoc('G').has(b) ? 1 : 0) || T.ecartDir(T.dirDe(u.hex, a), w) - T.ecartDir(T.dirDe(u.hex, b), w))[0] || null
  }
  /** Hex atteints en suivant les flèches avant, du plus loin au plus proche. */
  const versAvant = (s, u) => {
    const m = s.atteint(u), out = []
    const suivre = (h, n, seconde, vu) => { for (const [i, d] of (HEX[h].fl || []).slice(0, 2).entries()) { const v = d && T.versDir(h, d); if (!v || vu.includes(v) || !m.has(v)) continue; out.push([n + 1, seconde + i, v]); if (vu.length < 7 && !s.zoc('G').has(v)) suivre(v, n + 1, seconde + i, [...vu, v]) } }
    suivre(u.hex, 0, 0, [u.hex])
    return [...new Set(out.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(x => x[2]))]
  }

  // ---------- attaques alliées ----------
  const peutAttaquer = u => !u.disp && u.sup < 2
  /** Place les unités au contact de la cible, une à une (10.63) ; renvoie la situation obtenue et les mouvements. */
  const planApproche = (s0, us, cible, g, { sansRiviere = false } = {}) => {
    let s = s0; const att = [], mv = []
    for (const u of us) {
      if (g.pv && HEX[u.hex].pv && pas(s0.pile('A', u.hex)) < 4) continue
      const la = distance(u.hex, cible) === 1, m = s.atteint(u), autres = h => s.pile('A', h).filter(q => q.id !== u.id).length
      let l = vois(cible).filter(h => m.has(h) && s.place(u, h) && !(sansRiviere && T.estRiviere(h, cible)))
      if (la) l = autres(u.hex) ? l.filter(h => autres(h) < autres(u.hex)) : []
      l.sort((a, b) => (autres(a) ? 1 : 0) - (autres(b) ? 1 : 0) || m.get(b).pm - m.get(a).pm || autres(a) - autres(b) || (a < b ? -1 : 1))
      if (g.pv && tientPV(s, [u])) l = []
      const h = l.find(h => !(g.ligne && s.ouvreBreche(s.avec(u, h))))
      if (h) {
        const ch = s.chemin(u, h); s = s.avec(u, h); const tr = new Set(s.e.traverses)
        for (let i = 1; i < ch.length; i++) if (T.estRiviere(ch[i - 1], ch[i])) tr.add(T.cote(ch[i - 1], ch[i]))
        s = new Situation(s.u, { ...s.e, traverses: tr }); mv.push([u.id, h, ch]); att.push({ ...u, hex: h })
      } else if (la && !(sansRiviere && T.estRiviere(u.hex, cible))) att.push(u)
    }
    return { s, att, mv }
  }
  const valable = att => att.some(u => u.f > 0) || att.length > 1
  const seuils = { 4: [2, 1], 5: [2, 1], 6: [3, 0], 7: [2, 0], 8: [3, 0], 9: [1, 1], 10: [1, 1], 11: [2, 0], 12: [1, 1] }   // [rapport exigé, strictement supérieur]
  const cibles = s => [...s.occ('G').keys()].filter(h => !(PH.cibles || []).includes(h))
  const attaque = (s, meneur, c) => {
    if (meneur.sup || !peutAttaquer(meneur)) return false
    const A = PH.ai.A, g = garde(c), libre = u => !A.did[u.id] && peutAttaquer(u), masse = c.n <= 8
    const pile = s.pile('A', meneur.hex).filter(libre), suite = us => [meneur, ...us.filter(u => u.id !== meneur.id).sort(parSel)]
    let best = null
    for (const h of cibles(s)) {
      if (!s.procheUnite(meneur, h)) continue
      const autres = masse ? s.u.filter(u => u.sd === 'A' && A.u.includes(u.id) && libre(u) && !pile.includes(u) && s.procheUnite(u, h)) : []
      const p = planApproche(s, suite([...pile, ...autres]), h, g); if (!p.att.some(u => u.id === meneur.id) || !valable(p.att)) continue
      const F = R.forceAttaque(p.att, h), D = forceDefense(s, h); let [r, strict] = seuils[c.n]; if (c.n === 11 && meneur.q === 'e') r = 1
      if (strict ? F <= r * D : F < r * D) continue
      if (!best || (masse ? D > best.D : D < best.D)) best = { h, D, F, us: suite([...pile, ...autres]) }
    }
    if (!best) return false
    const { h } = best, memes = u => c.n <= 5 ? T.armeeAlliee(u.co) === T.armeeAlliee(meneur.co) : u.co === meneur.co
    const renf = s.u.filter(u => u.sd === 'A' && libre(u) && memes(u) && !best.us.some(q => q.id === u.id) && s.procheUnite(u, h)).sort(parSel)
    const p = planApproche(s, [...best.us, ...renf], h, g); PH.trace = []
    for (const [id, vers, ch] of p.mv) bouger(id, vers, ch)
    const ids = p.att.map(u => u.id)
    if (masse) ids.push(...redeployer(meneur, h, ids))
    log(`Carte Action ${c.n} (${c.ti}) : ${nom(meneur.id)} mène l’attaque de ${h}, force ${R.forceAttaque(p.att, h)} contre ${best.D}.`)
    combatAllie(ids, h, c, meneur); return true
  }
  /** Unités hors contact du corps, amenées au contact de la cible (10.64). */
  const redeployer = (meneur, cible, deja) => {
    const out = []
    for (const id of photo().u.filter(u => u.sd === 'A' && u.co === meneur.co && !deja.includes(u.id) && !PH.ai.A.did[u.id]).sort(parSel).map(u => u.id)) {
      const s = photo(), u = s.u.find(q => q.id === id); if (!u || !peutAttaquer(u) || !s.horsContact(u)) continue
      const att = [...deja, ...out].map(i => piece(i).hex)
      const l = vois(cible).filter(h => !s.pile('G', h).length && s.ville(h) !== 'G' && s.place(u, h) && tenable(s, u, h) && !(u.co === 'XXX' && !s.e.xxx && !T.ouestMeuse(h)))
        .map(h => [s.avec(u, h).encercle(cible, 'G') ? 0 : 1, R.flanc([...att, h], cible) ? 0 : 1, s.pile('A', h).length, h]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || (a[3] < b[3] ? -1 : 1))
      if (l.length) { const de = u.hex; deployer(id, l[0][3]); out.push(id); log(`${nom(id)}, hors contact, est redéployée de ${de} en ${l[0][3]} pour l’attaque (10.64).`) }
    }
    return out
  }

  // ---------- étape 2 : une carte Action pour une unité (10.4) ----------
  const agir = (id, c) => {
    const s = synchro(), u = s.u.find(q => q.id === id), A = PH.ai.A, g = garde(c); if (!u || u.disp) return false
    if (seuils[c.n]) return attaque(s, u, c)
    const pile = s.pile('A', u.hex).filter(q => !A.did[q.id] && !q.disp).sort((a, b) => (a.id === id ? -1 : b.id === id ? 1 : parSel(a, b)))
    const fait = (us, txt) => { for (const q of us) A.did[q.id] = 1; log(`Carte Action ${c.n} (${c.ti}) : ${us.map(q => nom(q.id)).join(' et ')} ${accorder(txt, us.length)}.`); return true }
    const aller = (us, h, txt, opt) => { PH.trace = []; const de = u.hex; allerVers(s, us, h, opt); return fait(us, `${txt} (${de} → ${h})`) }

    if (c.n <= 3) {   // Combler la brèche
      const m = s.atteint(u), z = s.sans(id).zoc('A')
      const l = [...m.keys()].filter(h => HEX[h].pos && s.vide(h) && (T.hv(h) >= 5 || !z.has(h)) && s.allemandsProches(h).length).sort((a, b) => T.hv(b) - T.hv(a) || m.get(a).pm - m.get(b).pm)
      for (const h of l) { const us = groupeVers(s, [u], h, g); if (us.length) return aller(us, h, 'occupe la position') }
      return false
    }
    if (c.n === 13) {   // Allemands exposés
      const l = cibles(s).filter(h => forceDefense(s, h) <= 2 && pile.some(q => s.procheUnite(q, h))).sort((a, b) => forceDefense(s, a) - forceDefense(s, b))
      for (const h of l) {
        const p = planApproche(s, pile, h, g, { sansRiviere: true }); if (!p.att.some(q => q.id === id)) continue
        PH.trace = []; for (const [i, v, ch] of p.mv) bouger(i, v, ch)
        fait(p.att, `surprend la pile allemande en ${h}, qui perd un pas`); PH.cibles = [...(PH.cibles || []), h]
        PH.cbt = { sens: 'A', expose: 1, hex: h, att: p.att.map(q => q.id), def: s.pile('G', h).map(q => q.id), st: 'pertesG', reste: 1, rec: 0, perduU: {}, chemin: [], notes: [] }
        suitePertesG(); return true
      }
      return false
    }
    if (c.n === 14 || c.n === 16 || c.n === 17) {   // Avancer, Mouvement
      if (c.n === 14 ? s.zocRavitaillee('G').has(u.hex) : vois(u.hex).some(v => s.pile('G', v).some(q => !q.sup))) return false
      const m = s.atteint(u), pm = (a, b) => m.get(a).pm - m.get(b).pm, essai = (l, txt) => { for (const h of l) { const us = groupeVers(s, pile, h, g); if (us.some(q => q.id === id)) return aller(us, h, txt) } return false }
      if (essai([...m.keys()].filter(h => HEX[h].pv && s.vide(h) && s.allemandsProches(h).length).sort((a, b) => HEX[b].pv - HEX[a].pv || pm(a, b)), 'occupe l’hex à PV')) return true
      if (essai([...m.keys()].filter(h => T.estVille(h) && s.vide(h) && s.ville(h) === 'G').sort(pm), 'prend le bourg allemand')) return true
      const f = HEX[u.hex].fl?.[0], av = h => { if (!f) return 0; const [x, y] = [T.versDir(u.hex, f) || u.hex, h]; return distance(x, y) - distance(u.hex, y) }
      for (const cb of [...s.occ('G').keys()].filter(h => distance(h, u.hex) > 1 && s.procheUnite(u, h)).sort((a, b) => distance(a, u.hex) - distance(b, u.hex) || av(a) - av(b))) {
        const n = h => s.pile('A', h).length, l = vois(cb).filter(h => m.has(h)).sort((a, b) => (n(a) ? 1 : 0) - (n(b) ? 1 : 0) || m.get(b).pm - m.get(a).pm)
        if (essai(l, `va au contact de ${cb}`)) return true
      }
      return essai(versAvant(s, u), 'avance')
    }
    if (c.n === 15) {   // Renforcer
      const faible = h => { const l = s.pile('A', h); return HEX[h].pv ? pas(l) <= 3 : force(l) <= 3 }
      const l = [...s.occ('A').keys()].filter(h => h !== u.hex && s.peutAller(u, h) && faible(h) && force(s.menacent(h)) >= 7).sort((a, b) => distance(a, u.hex) - distance(b, u.hex) || force(s.pile('A', a)) - force(s.pile('A', b)))
      for (const h of l) { const us = groupeVers(s, [u], h, g); if (us.length) { for (const q of s.pile('A', h)) if (A.u.includes(q.id)) A.did[q.id] = 1; return aller(us, h, 'renforce la pile') } }
      return false
    }
    if (c.n === 18) {   // Ouvrir une ligne de ravitaillement
      const m = s.atteint(u), sans = s.u.filter(q => q.sd === 'A' && !s.ravitaille('A', q.hex)), moi = sans.some(q => q.id === id); if (!sans.length) return false
      const gain = h => { const x = s.avec(u, h); return (moi ? (x.ravitaille('A', h) ? 1 : 0) : 0) + sans.filter(q => q.id !== id && x.ravitaille('A', q.hex)).length }
      const l = [...m.keys()].filter(h => s.vide(h)).map(h => [gain(h), h]).filter(x => x[0]).sort((a, b) => b[0] - a[0] || m.get(a[1]).pm - m.get(b[1]).pm)
      for (const [, h] of l) { const us = groupeVers(s, [u], h, g); if (us.length) return aller(us, h, 'rouvre une ligne de ravitaillement') }
      return false
    }
    if (c.n === 19 || c.n === 20) {   // Repli sous le feu
      if (T.hv(u.hex) >= 5 || vois(u.hex).length < 6 || !(s.encercle(u.hex) || s.danger(u.hex))) return false
      const opt = { sansZoc1: true }, m = s.atteint(u, opt), w = HEX[u.hex].fl?.[2] || 'W', cw = T.versDir(u.hex, w) || u.hex
      const l = [...m.keys()].filter(h => s.place(u, h) && s.enCom('A', h)).map(h => { const x = s.avec(u, h); return [x.danger(h) ? 1 : 0, x.ravitaille('A', h) ? 0 : 1, distance(cw, h), m.get(h).pm, h] })
        .sort((a, b) => { for (let i = 0; i < 4; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0 })
      return l.length ? aller([u], l[0][4], 'se replie sous le feu', opt) : false
    }
    if (c.n === 21 || c.n === 22) {   // Décrocher
      const ooc = !s.enCom('A', u.hex); if (T.hv(u.hex) >= 5 || !(ooc || s.danger(u.hex))) return false
      const m = s.atteint(u); if (!m.size) return false
      if (ooc) {
        const com = [...s.reseauCom('A')], d = h => s.enCom('A', h) ? 0 : Math.min(99, ...com.map(x => distance(x, h)))
        const l = [...m.keys()].map(h => [d(h), m.get(h).pm, h]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).filter(x => x[0] < d(u.hex) || !x[0])
        for (const [, , h] of l) { const us = groupeVers(s, pile, h, {}); if (us.some(q => q.id === id)) return aller(us, h, 'décroche') }
        return false
      }
      // en communication : hex par hex dans la direction de repli, jusqu'à sortir du danger et d'un hex dégagé
      let x = s, v = u, dernier = null, reste = u.mv; const ch = [u.hex]
      for (let i = 0; i < 6; i++) {
        const y = i ? new Situation(x.u.map(q => q.id === id ? { ...q, mv: reste } : q), x.e) : x, h = recul(y, { ...v, mv: reste }); if (!h) break
        const pmh = y.atteint({ ...v, mv: reste }).get(h).pm; if (i && pmh > reste) break
        x = x.avec(v, h); v = { ...v, hex: h }; reste -= pmh; dernier = h; ch.push(h)
        if ((!x.danger(h) && HEX[h].t !== 'C') || reste <= 0 || x.zoc('G').has(h)) break
      }
      if (!dernier) return false
      const us = groupeVers(s, pile, dernier, {}); if (us.some(q => q.id === id)) return aller(us, dernier, 'décroche')
      PH.trace = []; const de = u.hex; bouger(id, dernier, ch); return fait([u], `décroche (${de} → ${dernier})`)
    }
    return false
  }

  // ---------- combat : préparation ----------
  const contexte = b => {
    const s = photo(), U = ids => s.u.filter(u => ids.includes(u.id)), sd = b.sens
    const ami = sd === 'A' ? 'G' : 'A'
    const voisin = vois(b.hex).some(v => s.pile(ami, v).some(u => !u.disp && !u.sup) && !(PH.cibles || []).includes(v))
    return [s, { sd, att: U(b.att), def: U(b.def), hex: b.hex, tacA: b.tacA || [], tacD: b.tacD || [], jour: PH.day, ip: s.e.ip[ami].has(b.hex), voisin }]
  }
  /** Tactiques d'une carte alliée tirée pour un combat ; l'artillerie ne compte pas le 16 décembre (4.13). */
  const tactiquesCarte = n => {
    const f = CARD[n].sf, l = f.t === 'army' || f.t === 'all' ? ['Artillery', 'Airpower'] : o.tacs(n, PH.day)
    return PH.day === 16 ? l.filter(x => x !== 'Artillery') : l
  }
  const avecCorps = l => {   // Corps Artillery : artillerie, et une carte de plus pour une tactique
    if (!l.includes('Corps Artillery')) return l
    const n = o.drawA(); if (n == null) return l
    const plus = tactiquesCarte(n).filter(x => x !== 'Corps Artillery'); log(`Corps Artillery : carte ${n} tirée en plus, ${plus.join(' et ') || 'sans tactique'}.`); return [...l, ...plus]
  }
  const jeton = b => {
    if (!C.cup.length) return null
    const n = table.piocherJeton(); b.jetons.push(n); return n
  }
  const viderPlateau = () => { if (C.cur.length) table.finCombat() }

  function combatAllie(ids, h, c, meneur) {
    viderPlateau()
    const A = PH.ai.A, cmd = CARD[PH.ai.n].sf, bonus = cmd.tac || [], def = photo().pile('G', h).map(u => u.id)
    const b = { sens: 'A', hex: h, att: ids, def, tacA: [...c.tac, ...bonus], tacD: [], st: 'tactique', jetons: [], elite: c.n === 11 && meneur.q === 'e', action: c.n, rec: 0, chemin: [], perduU: {}, notes: [] }
    const n = o.drawA(); b.carte = n
    if (n != null) {
      const t = avecCorps(tactiquesCarte(n)).filter(x => !['Bug Out', 'Screen'].includes(x)); b.tacA.push(...t); log(`Carte alliée ${n} pour l’attaque : ${t.join(' et ') || 'aucune tactique'}.`)
      if (t.includes('Assault Coordination')) for (const u of photo().u) if (u.sd === 'A' && distance(u.hex, h) === 1 && peutAttaquer(u) && !A.did[u.id] && !b.att.includes(u.id)) { b.att.push(u.id); log(`Assault Coordination : ${nom(u.id)} se joint à l’attaque.`) }
      if (t.includes('Reinforce Battle')) {
        const s = photo(), l = s.u.filter(u => u.sd === 'A' && peutAttaquer(u) && !A.did[u.id] && !b.att.includes(u.id) && s.procheUnite(u, h)).sort(parSel)
        if (l.length) { const p = planApproche(s, s.pile('A', l[0].hex).filter(u => !A.did[u.id] && !b.att.includes(u.id) && peutAttaquer(u)).sort(parSel), h, { ligne: 1, pv: 1 }); for (const [i, v, ch] of p.mv) bouger(i, v, ch); for (const u of p.att) { b.att.push(u.id); log(`Reinforce Battle : ${nom(u.id)} se joint à l’attaque.`) } }
      }
    }
    if (PH.day === 16) b.tacA = b.tacA.filter(x => x !== 'Artillery')
    for (const i of b.att) { A.did[i] = 1; A.att = { ...A.att, [i]: 1 } }
    const s = photo()   // une position améliorée dont toutes les unités attaquent disparaît (16.34)
    for (const x of new Set(b.att.map(i => piece(i).hex))) if (s.e.ip.A.has(x) && s.pile('A', x).every(u => b.att.includes(u.id))) retirerMk(IP_A, x)
    if (b.tacA.includes('Engineers')) retirerMk(IP_G, h)
    PH.cbt = b
  }

  // ---------- combat : déroulement ----------
  const note = (b, m) => { b.notes.push(m); log(m) }
  /** Attaque alliée : la tactique allemande est choisie, les jetons sont tirés jusqu'à la rupture (13.42). */
  const lancerAttaqueAlliee = ({ carte = null, tactique = null } = {}) => {
    const b = PH.cbt; if (!b || b.sens !== 'A' || b.st !== 'tactique') return
    if (carte != null) { jouerTactique(carte); if (tactique) b.tacD.push(tactique); log(`Tactique allemande : ${tactique || 'sans effet'} (carte ${carte}).`) }
    b.def = photo().pile('G', b.hex).map(u => u.id); if (!b.def.length) { b.st = 'fini'; note(b, `${b.hex} est vide : pas de combat.`); return }
    if (['Combat Engineers', 'Engineers'].includes(tactique) && !T.estVille(b.hex) && !b.tacA.includes('Engineers') && !photo().e.ip.G.has(b.hex)) poserMk(IP_G, b.hex)
    let [s, c] = contexte(b); const { min, max } = R.tirage(c), rupture = b.elite || b.action === 11 ? 1 : pas(c.att) >= 5 ? 2 : 1, el = R.seuilElimination(s, c)
    const total = () => { const t = R.touches(b.jetons, s, c); if (b.elite) t.A = Math.max(0, t.A - 1); return t }
    for (let i = 0; i < min; i++) jeton(b)
    while (b.jetons.length < max) { const t = total(); if (t.A >= rupture || t.D >= el) { note(b, `L’Allié rompt le combat après ${b.jetons.length} jeton(s).`); break } if (jeton(b) == null) break }
    const t = total(), n = R.touchesNettes(t, c); b.faces = t.faces; b.brut = { A: t.A, D: t.D }; b.net = n; b.max = max
    note(b, `${b.jetons.length} jeton(s) : ${n.A} touche(s) sur l’Allié, ${n.D} sur vous${n.D < t.D ? ' (abri : −1)' : ''}.`)
    if (c.ip && t.D > 0) retirerMk(IP_G, b.hex)
    b.reste = n.D; b.limRec = c.def.some(u => u.disp || u.sup >= 3) ? 1 : 2; b.st = 'pertesG'; suitePertesG()
  }
  const jouerTactique = n => {
    const P = K.G, i = P.hand.indexOf(n); if (i < 0) return
    P.hand.splice(i, 1); (CARD[n].prim ? P.disP : P.disS).push(n)
  }
  const defenseurs = b => { const s = photo(); return s.u.filter(u => b.def.includes(u.id)) }
  /** Hex où un premier recul a dépassé l'empilement : la pile doit continuer, sinon perdre l'excédent (13.7). */
  const surEmpile = (sd, l) => { if (!l.length) return false; const p = photo().pile(sd, l[0].hex); return p.length > 3 || pas(p) > 6 }
  /** Choix du joueur pour la touche suivante : unités pouvant perdre un pas, hex de retraite. */
  const optionsG = () => {
    const b = PH.cbt; if (!b) return null
    if (b.sens === 'A' && b.st === 'pertesG') {
      const s = photo(), l = defenseurs(b), neuf = l.filter(u => !b.perduU[u.id])
      const rec = b.expose || b.rec >= (b.limRec ?? 2) ? [] : R.retraitesPermises(R.retraites(s, l, b.rec ? b.hex : null, b.reste > 1), pas(l))
      return { reste: b.reste, pas: rec.length && b.rec && surEmpile('G', l) ? [] : (neuf.length ? neuf : l).map(u => u.id), reculs: b.exces ? [] : rec, exces: !!b.exces }
    }
    if (b.sens === 'G' && b.st === 'pertesG') {
      const l = photo().u.filter(u => b.att.includes(u.id)), neuf = l.filter(u => !b.perduU[u.id]), src = neuf.length ? neuf : l, hx = src.filter(u => !b.perduH[u.hex])
      return { reste: b.reste, pas: (hx.length ? hx : src).map(u => u.id), reculs: [], disperser: b.pris >= 1 && b.pris < 3 && !b.disp }
    }
    return null
  }
  /** Passe à la suite quand il ne reste plus de touche à appliquer, ou plus d'unité. */
  function suitePertesG() {
    const b = PH.cbt
    if (b.sens === 'A') { if (b.reste > 0 && defenseurs(b).length) { if (b.expose && defenseurs(b).length === 1) allemandPerdPas(b.def.find(i => surCarte(piece(i)))); return }
      if (b.rec && surEmpile('G', defenseurs(b))) { b.exces = 1; b.reste = 1; return }
      finAttaqueAlliee() }
    else if (b.reste <= 0 || !photo().u.some(u => b.att.includes(u.id))) finAttaqueAllemande()
  }
  function allemandPerdPas(id) {
    const b = PH.cbt; if (!optionsG()?.pas.includes(id)) return
    const h = piece(id).hex, mort = perdrePas(id); b.reste--; b.perduU[id] = 1; if (b.sens === 'G') { b.perduH[h] = 1; b.pris++ }
    note(b, `${nom(id)} ${mort ? 'est éliminée' : 'perd un pas'}.`); suitePertesG()
  }
  const allemandRecule = vers => {
    const b = PH.cbt, r = optionsG()?.reculs.find(x => x.hex === vers); if (!r) return
    const l = defenseurs(b); if (!b.chemin.length) b.chemin.push(b.hex); b.chemin.push(vers)
    for (const u of l) Object.assign(piece(u.id), { hex: vers, dx: 0, dy: 0, o: haut() })
    if (r.cout) { const u = l.sort((x, y) => y.pas - x.pas)[0]; const mort = perdrePas(u.id); note(b, `Retraite sous contrôle allié : ${nom(u.id)} ${mort ? 'est éliminée' : 'perd un pas'} (13.7).`) }
    b.rec++; b.reste--; note(b, `Vos unités reculent en ${vers}.`)
    if (b.rec === 2) { disperser(l.map(u => u.id)); note(b, 'Deux hex de recul : vos unités sont dispersées.') }
    suitePertesG()
  }
  const allemandDisperse = () => { const b = PH.cbt; if (!optionsG()?.disperser) return; const abs = Math.min(b.reste, 3 - b.pris); b.disp = 1; b.pris += abs; b.reste -= abs; disperser(b.att); note(b, `Vos attaquants se dispersent : ${abs} touche(s) absorbée(s).`); suitePertesG() }

  // ---------- fin d'une attaque alliée : pertes puis avance ----------
  function finAttaqueAlliee() {
    const b = PH.cbt; PH.cibles = [...new Set([...(PH.cibles || []), b.hex, ...b.chemin.slice(-1)])]
    let disp = false, n = 0; const pU = {}, pH = {}, perdre = () => { const l = photo().u.filter(u => b.att.includes(u.id)); if (!l.length) return; const u = R.perteAlliee(l, pU, pH), mort = (pU[u.id] = 1, pH[u.hex] = 1, perdrePas(u.id)); n++; note(b, `${nom(u.id)} ${mort ? 'est éliminée' : 'perd un pas'}.`) }
    for (let i = 1; i <= Math.min(4, b.net?.A || 0); i++) {
      const l = photo().u.filter(u => b.att.includes(u.id)); if (!l.length) break
      if (i === 1) perdre(); else if (i === 2) { if (pas(l) < 4) disp = true; else perdre() } else if (i === 3) disp = true; else if (n === 1) perdre()
      if (disp && !b.disp) { b.disp = 1; disperser(l.map(u => u.id)); note(b, 'Les attaquants alliés sont dispersés.') }
    }
    if (!photo().pile('G', b.hex).length && !b.disp) avanceAlliee(b)
    b.st = 'fini'; viderPlateau()
  }
  const peutAvancer = (s, us, de, vers) => {
    const gue = s.gue(de, vers); if ((gue || (T.estRiviere(de, vers) && s.zoc('G').has(vers))) && s.e.traverses.has('av' + T.cote(de, vers))) return false
    if (!us.every(u => !(u.co === 'XXX' && !s.e.xxx && u.un !== '29A' && !T.ouestMeuse(vers)))) return false
    const x = us.reduce((q, u) => q.avec(u, vers), s), la = s.pile('A', vers)
    if (la.length + us.length > 3 || pas(la) + pas(us) > 6) return false
    if ((x.encercle(vers) || x.danger(vers)) && T.hv(vers) < 1) return false
    return !!HEX[vers].pv || !s.ouvreBreche(x)
  }
  function avanceAlliee(b) {
    const elim = !defenseurs(b).length, deux = !b.expose && (b.rec === 2 || elim), faits = new Set(); let nb = 0; const nb2 = {}
    PH.trace = []
    const av = [], sit = () => { const s = photo(); s.e.traverses = new Set(av); return s }
    for (const id of b.att.filter(i => surCarte(piece(i))).map(i => photo().u.find(u => u.id === i)).sort(parSel).map(u => u.id)) {
      if (faits.has(id)) continue
      const s = sit(), u = s.u.find(q => q.id === id); let us = [u]
      if (u.f < 0) { us = s.pile('A', u.hex).filter(q => b.att.includes(q.id) && q.f < 0 && !faits.has(q.id)); if (us.length < 2) { faits.add(id); continue } }   // seule et sans ZOC : n'avance pas
      us.forEach(q => faits.add(q.id)); const de = u.hex
      const chance = R.chanceAvance(de, b.hex, nb); if (!chance || !peutAvancer(s, us, de, b.hex)) continue
      const noms = us.map(q => nom(q.id)).join(' et ')
      if (chance < 10 && lancer(`Avance de ${noms}, 1–${chance}`, x => x <= chance ? 'avance' : 'reste sur place') > chance) continue
      if (T.estRiviere(de, b.hex)) av.push('av' + T.cote(de, b.hex)); us.forEach(q => bouger(q.id, b.hex, [de, b.hex])); nb += us.length; note(b, `${noms} ${accorder('avance', us.length)} en ${b.hex}.`)
      if (!deux || !us.every(meca) || s.gue(de, b.hex)) continue
      const s2 = sit(), z = s2.zoc('G'), fl = HEX[b.hex].fl || [], suivi = b.rec === 2 ? b.chemin[1] : null
      const ok = v => v && v !== de && !s2.pile('G', v).length && (v === suivi || (!(z.has(b.hex) && z.has(v)) && !s2.gue(b.hex, v) && !(HEX[v].t === 'F' && !s2.route(b.hex, v))))
      const v = [fl[0] && T.versDir(b.hex, fl[0]), fl[1] && T.versDir(b.hex, fl[1]), suivi].find((h, i) => (i === 2 || fl[i]) && ok(h)); if (!v) continue
      const us2 = us.map(q => s2.u.find(x => x.id === q.id)), ch = R.chanceAvance(b.hex, v, nb2[v] || 0); if (!ch || !peutAvancer(s2, us2, b.hex, v)) continue
      if (ch < 10 && lancer(`Second hex d’avance de ${noms}, 1–${ch}`, x => x <= ch ? 'avance' : 'reste en ' + b.hex) > ch) continue
      if (T.estRiviere(b.hex, v)) av.push('av' + T.cote(b.hex, v)); us2.forEach(q => bouger(q.id, v, [b.hex, v])); nb -= us.length; nb2[v] = (nb2[v] || 0) + us.length; note(b, `${noms} ${accorder('poursuit', us.length)} en ${v}.`)
    }
  }

  // ---------- attaque allemande contre les Alliés (13.2 à 13.7) ----------
  /** Piles alliées attaquables et unités allemandes au contact. */
  const attaquables = () => {
    const s = photo(); return [...s.occ('A').keys()].filter(h => !(PH.cibles || []).includes(h) || (PH.recul || []).some(i => piece(i).hex === h))
      .map(h => ({ hex: h, def: s.pile('A', h).map(u => u.id), att: s.u.filter(u => u.sd === 'G' && distance(u.hex, h) === 1 && peutAttaquer(u) && !u.oof && !(PH.ontAttaque || []).includes(u.id)).map(u => u.id) })).filter(x => x.att.length).sort((a, b) => a.hex < b.hex ? -1 : 1)
  }
  /** Le joueur déclare une attaque ; l'IA tire la carte alliée et prépare sa défense. */
  const declarerAttaque = ({ hex, ids, tactiques = [] }) => {
    viderPlateau(); synchro(); PH.trace = []
    for (const t of tactiques) if (t.carte != null) { jouerTactique(t.carte); PH.cv = (PH.cv || 0) + (CARD[t.carte].cv || 0); PH.np = (PH.np || 0) + 1 }
    const recul = (PH.recul || []).filter(i => piece(i).hex === hex), s = photo()
    const b = PH.cbt = { sens: 'G', hex, att: [...ids], def: s.pile('A', hex).filter(u => !recul.includes(u.id)).map(u => u.id), recul, tacA: tactiques.map(t => t.nm).filter(Boolean), tacD: [], jetons: [], st: 'plus', rec: 0, chemin: [], perduU: {}, perduH: {}, pris: 0, notes: [] }
    if (!b.def.length) { eliminer(b, recul); b.st = 'fini'; return }
    log(`Vous attaquez ${hex}${b.tacA.length ? ' avec ' + b.tacA.join(', ') : ''}.`)
    if (b.tacA.includes('Combat Engineers')) retirerMk(IP_A, hex)
    if (!(PH.day === 16 && PH.first) && defenseurs(b).some(u => !u.sup)) carteDefense(b)
    if (b.st === 'fini') return
    const [, c] = contexte(b), t = R.tirage(c); b.min = t.min; b.max = t.max
    for (let i = 0; i < t.min; i++) jeton(b)
    compter(b); if (t.max <= b.jetons.length) resoudreAttaque()
  }
  const compter = b => { const [s, c] = contexte(b), t = R.touches(b.jetons, s, c); b.faces = t.faces; b.brut = { A: t.A, D: t.D }; b.net = R.touchesNettes(t, c); return [s, c] }
  const eliminer = (b, ids) => { for (const i of ids) if (surCarte(piece(i))) { while (!perdrePas(i)); note(b, `${nom(i)}, déjà en retraite, est éliminée (13.74).`) } }
  function carteDefense(b) {
    const n = o.drawA(); if (n == null) return; b.carte = n
    const s = photo(), l = defenseurs(b), f = CARD[n].sf, h = b.hex, u0 = l[0]
    if (l.some(u => o.inForm(f, u)) && s.enCom('A', h) && !s.danger(h) && pas(l) < 4) {   // défenseur non détecté (13.2)
      const dans = u => f.t === 'all' ? T.armeeAlliee(u.co) === T.armeeAlliee(u0.co) : o.inForm(f, u), pr = u => l.some(q => q.dv && q.dv === u.dv && q.co === u.co) ? 0 : l.some(q => q.co === u.co) ? 1 : 2
      const cand = [...S.filter(q => q.loc === 'res' && !byId[q.id].mk && byId[q.id].fm?.sd === 'A').map(q => [unite(q), 0]), ...s.u.filter(u => u.sd === 'A' && u.hex !== h).map(u => [u, 1])]
        .filter(([u, hc]) => dans(u) && s.place({ ...u, sd: 'A' }, h) && !(u.co === 'XXX' && !T.ouestMeuse(h) && !s.e.xxx)).sort((a, c) => pr(a[0]) - pr(c[0]) || a[1] - c[1] || parSel(a[0], c[0]))
      const x = cand.find(([u, hc]) => !hc || s.horsContact(u))
      if (x) { deployer(x[0].id, h); b.def.push(x[0].id); note(b, `Carte alliée ${n} : défenseur non détecté, ${nom(x[0].id)} rejoint ${h} (13.2).`); return }
    }
    if (l.every(u => u.disp)) { note(b, `Carte alliée ${n} : défenseurs dispersés, pas de tactique.`); return }
    b.tacD = avecCorps(tactiquesCarte(n)).filter(x => x !== 'Assault Coordination'); note(b, `Carte alliée ${n} : ${b.tacD.join(' et ') || 'aucune tactique'}.`)
    if (b.tacD.includes('Engineers') && !b.tacA.includes('Combat Engineers') && !T.estVille(h) && !s.e.ip.A.has(h)) poserMk(IP_A, h)
    if (b.tacD.includes('Reinforce Battle')) {
      const F = force(l), c = s.u.filter(u => u.sd === 'A' && u.hex !== h && !(PH.recul || []).includes(u.id) && s.peutAller(u, h)).sort(parSel)
      for (const u of c) { const us = groupeVers(s, s.pile('A', u.hex).sort(parSel), h, { ligne: 1, pv: 1 }); if (us.length && force(us) <= F) { allerVers(s, us, h); us.forEach(q => b.def.push(q.id)); note(b, `Reinforce Battle : ${us.map(q => nom(q.id)).join(' et ')} ${accorder('rejoint', us.length)} ${h}.`); break } }
    }
    if (b.tacD.includes('Bug Out')) decrochage(b)
  }
  function decrochage(b) {
    const [s, c] = contexte(b), l = c.def, h = b.hex, [a, d] = R.rapport(s, c)
    if (PH.day <= 18) {
      if (a < 3 * d || !s.enCom('A', h)) return
      if (tenue(b, s, l, 'Bug Out')) return
      reculAllie(b, true); reculAllie(b, false); note(b, 'Bug Out : la pile alliée décroche sans combattre. Vos unités peuvent avancer.'); finDefense(b); b.st = 'fini'; return
    }
    if (pas(l) < 3 || s.encercle(h) || l.length < 2) return
    const u = [...l].sort(parSel).pop(), p = TOUS.filter(x => HEX[x].pos && s.vide(x) && s.ville(x) !== 'G' && s.ravitaille('A', x) && !s.allemandsProches(x).length).sort((x, y) => distance(x, h) - distance(y, h) || T.col(y) - T.col(x))[0]
    if (p) { deployer(u.id, p); b.def = b.def.filter(i => i !== u.id); note(b, `Bug Out : ${nom(u.id)} se replie en ${p} avant le combat.`) }
  }
  /** Test de tenue : vrai si la pile tient (elle perd un pas), faux si elle recule. */
  const tenue = (b, s, l, titre = 'Test de tenue') => { const ch = R.chanceTenue(s, l, b.att.map(i => piece(i).hex), b.rec ? b.hex : null, b.rec > 0); return lancer(`${titre} en ${l[0].hex}, chance ${ch}`, x => x <= ch ? 'tient' : 'recule') <= ch }
  function reculAllie(b, encore) {
    const s = photo(), l = defenseurs(b); if (!l.length) return false
    const r = R.retraiteAlliee(s, l, b.rec ? b.hex : null, encore) || (encore ? R.retraiteAlliee(s, l, b.rec ? b.hex : null, false) : null); if (!r) return false
    const de = l[0].hex; if (!b.chemin.length) b.chemin.push(b.hex); b.chemin.push(r.hex)
    for (const u of l) bouger(u.id, r.hex, [de, r.hex])
    b.rec++; note(b, `${l.map(u => nom(u.id)).join(' et ')} ${accorder('recule', l.length)} en ${r.hex}.`); if (r.cout) pertePas(b, 'retraite sous contrôle allemand')
    return true
  }
  function pertePas(b, pq) { const l = defenseurs(b); if (!l.length) return; const u = R.perteAlliee(l, b.perduU, {}), mort = perdrePas(u.id); b.perduU[u.id] = 1; note(b, `${nom(u.id)} ${mort ? 'est éliminée' : 'perd un pas'}${pq ? ` (${pq})` : ''}.`) }
  /** Le joueur a choisi combien de jetons il tire en plus. */
  const tirerEnPlus = k => { const b = PH.cbt; if (!b || b.sens !== 'G' || b.st !== 'plus') return; for (let i = 0; i < Math.min(k, b.max - b.min); i++) jeton(b); compter(b); resoudreAttaque() }
  function resoudreAttaque() {
    const b = PH.cbt, [, c] = compter(b), n = b.net; note(b, `${b.jetons.length} jeton(s) : ${n.D} touche(s) sur l’Allié, ${n.A} sur vous.`)
    if (c.ip && b.brut.D > 0) retirerMk(IP_A, b.hex)
    const lim = c.def.some(u => u.disp || u.sup >= 3) ? 1 : 2
    for (let r = n.D; r > 0; r--) {   // priorités A à D (13.52)
      const s = photo(), l = defenseurs(b); if (!l.length) break
      if (b.rec >= lim) { pertePas(b); continue }
      if (b.rec && surEmpile('A', l)) { if (!reculAllie(b, false)) pertePas(b); continue }
      let fuit = r >= pas(l)
      if (!fuit) { const u = R.perteAlliee(l, b.perduU, {}), p = byId[u.id], k = lvOf(piece(u.id)) + 1, v = VAL[p.st?.[k]], x = v ? l.map(q => q.id === u.id ? { ...q, f: v[0], pas: q.pas - 1 } : q) : l.filter(q => q.id !== u.id); fuit = s.exerce(l, l[0].hex, 'A') && !s.exerce(x, l[0].hex, 'A') }
      if (!fuit) fuit = !tenue(b, s, l)
      if (!fuit || !reculAllie(b, r > 1 && b.rec + 1 < lim)) pertePas(b)
    }
    while (b.rec && surEmpile('A', defenseurs(b))) pertePas(b, 'empilement dépassé')
    finDefense(b); b.reste = n.A; b.st = 'pertesG'; suitePertesG()
  }
  function finDefense(b) {
    if (b.rec === 2 && !b.tacD.includes('Bug Out')) { disperser(defenseurs(b).map(u => u.id)); if (defenseurs(b).length) note(b, 'Deux hex de recul : la pile alliée est dispersée.') }
    if (b.recul.length && (b.rec || !defenseurs(b).length)) eliminer(b, b.recul)
    PH.cibles = [...new Set([...(PH.cibles || []), b.rec ? b.chemin.at(-1) : b.hex])]; if (b.rec) PH.recul = [...(PH.recul || []), ...defenseurs(b).map(u => u.id)]
    PH.ontAttaque = [...(PH.ontAttaque || []), ...b.att]
  }
  function finAttaqueAllemande() { const b = PH.cbt; b.st = 'fini'; viderPlateau(); for (const i of b.att) piece(i).moved = false   // libres d'avancer
    if (!photo().pile('A', b.hex).length) { b.avance = b.disp ? 0 : b.rec === 2 || !defenseurs(b).length ? 2 : 1; note(b, b.disp ? `${b.hex} est vide, mais vos unités dispersées n’avancent pas.` : `${b.hex} est vide : avancez vos attaquants d’un hex${b.avance === 2 ? ', deux pour les unités mécanisées' : ''} (13.8).`) } }
  const fermerCombat = () => { if (PH.cbt?.st === 'fini') PH.cbt = null }

  // ---------- activation pas à pas (10.1) ----------
  /** Joue la prochaine action de l'activation. Renvoie faux quand tout est terminé. */
  const pasActivation = () => {
    const A = PH.ai.A; if (PH.cbt) { if (PH.cbt.st !== 'fini') return true; PH.cbt = null }
    if (A.stage === 1) {
      const s = synchro(); A.dispDebut = A.dispDebut || s.u.filter(u => A.u.includes(u.id) && u.disp).map(u => u.id); for (const i of A.dispDebut) A.disp[i] = true
      A.vus = A.vus || {}
      for (const u of s.u.filter(u => A.u.includes(u.id) && !A.vus['e' + u.id]).sort(parSel)) { A.vus['e' + u.id] = 1; PH.trace = []; if (retourLignes(u.id)) return true }
      A.stage = 2
    }
    if (A.stage === 2) {
      for (; A.ci < A.cs.length; A.ci++) {
        const c = o.AC[A.cs[A.ci]], lo = Math.min(c.a, c.b), hi = Math.max(c.a, c.b)
        for (;;) {
          const l = photo().u.filter(u => A.u.includes(u.id) && !A.did[u.id] && !A.disp[u.id] && !u.disp && !A.vus[A.ci + ':' + u.id] && u.sel >= lo && u.sel <= hi).sort((a, b) => c.a > c.b ? parSel(b, a) : parSel(a, b))
          if (!l.length) break
          A.vus[A.ci + ':' + l[0].id] = 1; if (agir(l[0].id, c)) return true
        }
        log(`Carte Action ${c.n} (${c.ti}) : vérifiée.`)
      }
      A.stage = 3
    }
    if (A.stage === 3) {
      const s = photo(), hexs = new Set(s.u.filter(u => A.u.includes(u.id) && !A.did[u.id] && !A.disp[u.id] && peutIP(s, u)).map(u => u.hex)), ok = [...hexs].filter(h => poserMk(IP_A, h))
      if (ok.length) log(`Positions améliorées en ${ok.join(', ')} (10.1).`); A.stage = 4; PH.trace = []
    }
    const d = (A.dispDebut || []).filter(i => surCarte(piece(i)) && !A.att?.[i]); for (const i of d) { piece(i).disp = false; retirerMk('Dispursed_Allied.png', piece(i).hex) }
    if (d.length) log(`Unités alliées reconstituées : ${d.map(nom).join(', ')} (10.73).`)
    return false
  }

  // ---------- phases ----------
  const nouvelleImpulsion = () => { synchro(); Object.assign(PH, { trav: [], cibles: [], recul: [], ontAttaque: [], cbt: null, trace: [] }) }
  /** Phase de ravitaillement des unités alliées (14.2, 14.3) et retrait des barrages coupés. */
  const phaseRavitaillement = () => {
    if (PH.day < 17 || PH.ravJour === PH.day) return; PH.ravJour = PH.day
    const s = synchro(), bilan = [[], [], []]
    for (const u of s.u.filter(u => u.sd === 'A')) {
      const p = piece(u.id); for (const m of SUPS.slice(1)) retirerMk(`${m}_Allied.png`, u.hex)
      if (s.ravitaille('A', u.hex)) { p.sup = 0; continue }
      if (u.sup < 3) { p.sup = u.sup + 1; bilan[p.sup - 1].push(nom(u.id)); continue }
      const seuil = u.q === 'e' ? 2 : u.q === 'v' ? 6 : 4, r = lancer(`Reddition de ${nom(u.id)}, 1–${seuil}`, x => x <= seuil ? 'perd un pas' : 'tient')
      if (r <= seuil && perdrePas(u.id)) log(`${nom(u.id)} se rend.`)
    }
    bilan.forEach((l, i) => { if (l.length) log(`Unités alliées : ${l.join(', ')} — ${ETATS_RAV[i + 1]} (14.3).`) }); if (!bilan.flat().length) log('Toutes les unités alliées sont ravitaillées.')
    for (const h of s.e.barrages) if (!s.enCom('A', h) || !s.enCom('G', h)) { retirerMk(BARRAGE, h); log(`Barrage de ${h} hors communication : retiré.`) }
  }
  const finDeJour = () => { for (const s of S) { if (s.disp) s.disp = false; if (s.oof) s.oof = false } for (const s of S) if (surCarte(s) && /^(Dispursed_|Out_Of_Fuel)/.test(byId[s.id].img || '')) s.loc = 'pool' }

  return { photo, synchro, critere, deployerReserves, pasActivation, lancerAttaqueAlliee, optionsG, allemandPerdPas, allemandRecule, allemandDisperse, attaquables, declarerAttaque, tirerEnPlus, fermerCombat, nouvelleImpulsion, phaseRavitaillement, finDeJour, forceDefense, unite }
}
