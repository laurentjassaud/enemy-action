// Moteur de la table : état d'une partie et règles du jeu à deux joueurs.
// Il ne touche pas au DOM : les composants Vue affichent l'état, qui est réactif.
// En solo, le moteur du camp adverse (soloAllemand.js ou soloAllie.js) se branche dessus.
import { reactive } from 'vue'
import { donneesPour } from './donnees.js'
import { IMGS } from './donnees.js'
import { centre, hexEn } from '../lib/hex.js'
import { pontsDe, pontVers } from '../lib/ponts.js'
import { melanger, tirerAuHasard, hasard } from '../lib/hasard.js'
import { PHASES } from '../lib/format.js'

export const CLE_PREFS = 'eaa2p-prefs'
/** Préfixe de sauvegarde, identique à la table HTML d'origine : les parties en cours sont reprises. */
export const prefixe = (mode, camp) => mode === 'solo' ? (camp === 'A' ? 'eaaas-s' : 'eaags-s') : 'eaa2p-s'

/** Remplace le contenu d'un objet réactif sans changer son identité (les moteurs solo en gardent la référence). */
export const remplacer = (cible, source) => {
  if (Array.isArray(cible)) { cible.splice(0, cible.length, ...source); return cible }
  for (const k of Object.keys(cible)) delete cible[k]
  return Object.assign(cible, source)
}

const tasseNeuve = D => ({ cup: D.chits.map(c => c.n), aside: [], cur: [] })

/**
 * Crée une table de jeu.
 * @param {{mode:'2p'|'solo', side:'G'|'A', scen:string}} PR  préférences de la couverture
 * @param {Storage|null} stockage  localStorage, ou null (tests)
 */
export function creerTable(PR, stockage = globalThis.localStorage ?? null) {
  const SOLO = PR.mode === 'solo', ASOLO = SOLO && PR.side === 'A'
  const DATA = donneesPour(PR.mode, PR.side)
  if (!DATA.scen[PR.scen]) PR.scen = '1'
  const SC = PR.scen, SCN = DATA.scen[SC], NS = prefixe(PR.mode, PR.side) + SC + '-'
  DATA.pieces = SCN.pieces
  const G = DATA.grid, MW = DATA.map.w, MH = DATA.map.h
  const CARD = Object.fromEntries(DATA.cards.map(c => [c.n, c]))
  const CH = Object.fromEntries(DATA.chits.map(c => [c.n, c]))
  const byId = Object.fromEntries(DATA.pieces.map(p => [p.id, p]))

  const lire = k => { try { return JSON.parse(stockage?.getItem(NS + k)) } catch { return null } }
  const ecrire = (k, v) => { try { stockage?.setItem(NS + k, JSON.stringify(v)) } catch { /* stockage plein ou absent */ } }

  // ---------- état ----------
  const init = () => DATA.pieces.map((p, i) => ({ id: p.id, hex: p.hex, moved: false, dx: p.dx, dy: p.dy, o: i, loc: p.loc, day: p.day || null, lv: p.lv || 0 }))
  const S = reactive(init()), undo = reactive([])
  { const s = lire('pieces'); if (s && (s.length === S.length || (SOLO && s.every(q => byId[q.id])))) {   // partie d'avant la réserve de marqueurs : on la complète
    const sauve = new Map(s.map(q => [q.id, q])); remplacer(S, S.map(q => sauve.get(q.id) || q))
  } }
  const C = reactive(tasseNeuve(DATA))
  { const s = lire('chits'); if (s && s.cup && s.aside && s.cur) remplacer(C, s) }
  const K = reactive({}), PH = reactive({})
  let kOk = false, phOk = false
  { const s = lire('cards'); if (s && s.G && s.A && s.G.future && (!SOLO || (ASOLO ? s.G.dis : s.X))) { remplacer(K, s); kOk = true } }
  { const s = lire('phase'); if (s && s.day) { remplacer(PH, s); phOk = true } }

  /** État d'interface partagé par les composants (messages, sélection, fenêtres). */
  const ui = reactive({
    dlog: '', selCard: null, actifsCarte: [],
    tasseNote: '', tasseBleu: false, tasseOuverte: false, calOuvert: false, carteSeule: false, couverture: true,
    agrandie: null, focus: null, topZ: 0, iaReduite: false,
  })

  const sauver = () => { ecrire('pieces', S); ecrire('cards', K); ecrire('phase', PH); ecrire('chits', C) }

  // ---------- pions ----------
  const lvOf = s => s.lv ?? byId[s.id].lv ?? 0
  const imgOf = s => { const p = byId[s.id]; return p.st ? p.st[Math.min(lvOf(s), p.st.length - 1)] : p.img }
  const pname = s => { const p = byId[s.id]; return p.stn ? p.name.replace(/\(\d pas\)/, `(${p.stn[Math.min(lvOf(s), p.stn.length - 1)]} pas)`) : p.name }
  const ordreMax = () => Math.max(...S.map(q => q.o))
  const center = h => centre(G, h), hexAt = (x, y) => hexEn(G, x, y)

  /** Pose un pion dans un hex (glisser-déposer sur la carte). */
  const deplacer = (id, vers) => {
    const s = S.find(q => q.id === id); if (!s || !vers || vers === s.hex && s.loc === 'map') return false
    undo.push({ id, hex: s.hex, o: s.o, dx: s.dx, dy: s.dy, pont: s.pont })
    Object.assign(s, { hex: vers, moved: true, dx: 0, dy: 0, o: ordreMax() + 1 }); return true
  }
  /** Pose un pion de la carte dans une zone hors carte (éliminé, sorti, réserve). */
  const versZone = (id, zone, lbl) => {
    const s = S.find(q => q.id === id); undo.push({ id, hex: s.hex, o: s.o, dx: s.dx, dy: s.dy, pont: s.pont, loc: 'map' })
    s.loc = zone; s.moved = false; s.place = null; note2(`${byId[id].name} → ${lbl}.`)
  }
  /** Déploie sur la carte un pion hors carte (réserve, OKW, von der Heydte, réserve de marqueurs). */
  const deployer = (id, h) => {
    const s = S.find(q => q.id === id); if (!s || !h) return
    Object.assign(s, { place: s.loc === 'res' ? cleImpulsion() : null, loc: 'map', hex: h, dx: 0, dy: 0, moved: false, o: ordreMax() + 1 })
    note2(byId[s.id].mk ? `${pname(s)} : marqueur placé en ${h}.` : `${pname(s)} déployée en ${h}.`)
    if (ASOLO && GS.dep) GS.dep(s)
  }
  /** Unité passée du calendrier à la réserve aujourd'hui : elle ne peut pas encore être déployée depuis le calendrier. */
  const vientDArriver = s => s.loc === 'res' && (s.arr ?? s.day) === PH.day
  /** Repère de l'impulsion en cours : une unité sortie de la réserve peut y revenir tant qu'il n'a pas changé. */
  const cleImpulsion = () => `${PH.day}/${PH.ph}/${PH.imp}`
  const peutReplacer = id => { const s = S.find(q => q.id === id); return !!s && s.loc === 'map' && !!s.place && s.place === cleImpulsion() }
  /** Ramène dans la réserve une unité qui vient d'en être déployée. */
  const replacer = id => {
    if (!peutReplacer(id)) return false
    const s = S.find(q => q.id === id); Object.assign(s, { loc: 'res', place: null, moved: false })
    remplacer(undo, undo.filter(u => u.id !== id)); GS.replier?.(s); note2(`${pname(s)} replacée dans la réserve.`); return true
  }
  const annuler = () => { const u = undo.pop(); if (!u) return; const s = S.find(q => q.id === u.id); Object.assign(s, { hex: u.hex, o: u.o, dx: u.dx, dy: u.dy, pont: u.pont, moved: false, loc: u.loc || s.loc }) }
  const debloquer = () => { S.forEach(s => { s.moved = false; s.place = null }); undo.length = 0 }
  /** Clic droit : perte d'un pas ; avec Maj ou Alt, un pas regagné. */
  const changerPas = (id, regagner) => {
    let s = S.find(q => q.id === id)
    if (byId[s.id].mk) { const u = S.filter(q => q.loc === 'map' && q.hex === s.hex && !byId[q.id].mk).sort((a, b) => b.o - a.o)[0]; if (!u) return; s = u }
    const p = byId[s.id]; if (!p.st || p.st.length < 2) return
    const l = lvOf(s), nl = regagner ? Math.max(0, l - 1) : Math.min(p.st.length - 1, l + 1); if (nl === l) return
    s.lv = nl; note2(`${pname(s)} : ${nl > l ? 'perte d’un pas' : 'un pas regagné'} (clic droit : perdre un pas · Maj + clic droit : regagner).`)
  }

  // ---------- ponts détruits : la flèche du marqueur désigne le côté d'hex du pont ----------
  const estPontDetruit = id => byId[id].img === 'Blown_Bridge.png'
  /** Pont désigné (angle depuis l'est) : celui choisi, sinon celui du côté où le marqueur est décalé, sinon le premier de l'hex. */
  const pontDesigne = s => pontsDe(s.hex).includes(s.pont) ? s.pont : pontVers(s.hex, s.dx, s.dy)
  /** Rotation du marqueur en degrés ; sa flèche pointe vers le haut au repos. */
  const rotationDe = s => { const a = estPontDetruit(s.id) ? pontDesigne(s) : null; return a === null ? 0 : (a + 90) % 360 }
  /** Tourne la flèche vers le pont le plus proche d'un point de la carte. */
  const viserPont = (id, x, y) => {
    const s = S.find(q => q.id === id); if (!s || !estPontDetruit(id) || s.loc !== 'map') return
    const [cx, cy] = center(s.hex), a = pontVers(s.hex, x - cx, y - cy)
    if (a === null) note2(`Aucun pont en ${s.hex} : la flèche du marqueur ne désigne rien.`); else s.pont = a
  }
  /** Clic droit sur un pont détruit : passe au pont suivant de l'hex. */
  const pontSuivant = id => {
    const s = S.find(q => q.id === id), l = pontsDe(s.hex)
    if (!l.length) note2(`Aucun pont en ${s.hex}.`)
    else if (l.length === 1) note2(`Un seul pont en ${s.hex} : la flèche le désigne déjà.`)
    else s.pont = l[(l.indexOf(pontDesigne(s)) + 1) % l.length]
  }

  // ---------- jetons de combat ----------
  const viderTasse = () => remplacer(C, tasseNeuve(DATA))
  /** Position libre du jeton suivant dans le plateau de la modale. */
  const caseJeton = (i, largeur = 600) => { const cols = Math.max(1, Math.floor((largeur - 10) / 170)); return [10 + (i % cols) * 170, 10 + Math.floor(i / cols) * 92] }
  const piocherJeton = (largeur) => {
    if (!C.cup.length) return null
    const n = C.cup.splice(Math.floor(hasard() * C.cup.length), 1)[0], [x, y] = caseJeton(C.cur.length, largeur)
    C.cur.push({ n, x, y, z: C.cur.length + 1 })
    if (CH[n].blue && C.aside.length) { const m = C.aside.length; C.cup.push(...C.aside); C.aside = []; ui.tasseNote = `les ${m} jetons des combats précédents retournent dans la tasse (9.41). Les jetons de ce combat restent tirés.` }
    else if (CH[n].blue) ui.tasseNote = 'aucun jeton des combats précédents à remettre dans la tasse (9.41).'
    else if (!C.blueNote) ui.tasseNote = `${C.cur.length} jeton(s) tiré(s) pour ce combat.`
    // le message du jeton bleu reste affiché jusqu'à la fin du combat
    if (CH[n].blue) C.blueNote = 1
    ui.tasseBleu = !!C.blueNote
    return n
  }
  const finCombat = () => { C.aside.push(...C.cur.map(c => c.n)); C.cur = []; C.blueNote = 0; ui.tasseBleu = false; ui.tasseNote = 'Jetons du combat mis de côté. Ils restent hors de la tasse jusqu’au prochain jeton bleu ou à la fin de la journée.' }
  const remplirTasse = () => { viderTasse(); ui.tasseBleu = false; ui.tasseNote = 'Les 60 jetons sont dans la tasse (fin de journée).' }

  // ---------- cartes de commandement (3.0, 4.II, 5.0) ----------
  const handLim = (s, d) => SOLO ? GS.lim() : s === 'G' ? 7 : DATA.cal[d].h
  const shuffle = melanger, pickRand = tirerAuHasard
  const fuelOut = (n, d) => Object.entries(CARD[n].fuel || {}).filter(([, v]) => v.includes(d)).map(([k]) => k)
  /** Composition initiale : cartes datées du premier jour (ou d'avant), le reste attend sa date. */
  const initCards = () => {
    if (SOLO) return GS.init()
    const D = { side: PR.side, hide: false, min: false, played: [], okwIn: false }
    for (const s of ['G', 'A']) {
      const mine = DATA.cards.filter(c => c.side === s)
      D[s] = {
        deck: mine.filter(c => c.prim && c.date !== 'OR' && c.date <= SCN.start).map(c => c.n),
        avail: mine.filter(c => !c.prim && c.date !== 'OR' && c.date <= SCN.start).map(c => c.n),
        future: mine.filter(c => c.date !== 'OR' && c.date > SCN.start).map(c => c.n),
        okw: mine.filter(c => c.date === 'OR').map(c => c.n), hand: [], disP: [], disS: [],
      }
    }
    return D
  }
  /** Phase II d'une journée : étapes 1 à 5 de la séquence de jeu. */
  const dayPrep = (D, d, opt = {}) => {
    if (SOLO) return GS.prep(D, d, opt)
    const log = []
    for (const s of ['G', 'A']) {
      const P = D[s]
      for (const n of [...P.hand, ...P.deck]) (CARD[n].prim ? P.disP : P.disS).push(n) // cartes restées en jeu la veille
      P.hand = []; P.deck = []
      for (const q of D.played.filter(q => q.side === s)) (CARD[q.n].prim ? P.disP : P.disS).push(q.n)
      const enter = P.future.filter(n => CARD[n].date === d); P.future = P.future.filter(n => CARD[n].date !== d)
      if (s === 'G' && D.okwIn === d) { enter.push(...P.okw); P.okw = [] }
      for (const n of enter) (CARD[n].prim ? P.deck : P.avail).push(n)                 // 1
      const nb = opt[s] ?? (s === 'G' ? DATA.cal[d].g : DATA.cal[d].a)
      const drawn = pickRand(P.avail, nb)                                                // 2
      P.avail.push(...P.disS); P.disS = []                                               // 3
      P.deck.push(...P.disP, ...drawn); P.disP = []; shuffle(P.deck)                     // 4-5
      log.push(`${s === 'G' ? 'Allemand' : 'Allié'} : ${P.deck.length} cartes en pioche${enter.length ? ` (${enter.length} nouvelle(s))` : ''}`)
    }
    D.played = []; return log.join(' · ')
  }
  /** Tire des cartes jusqu'à la limite de main d'un camp ; renvoie les cartes tirées. */
  const remplirMain = s => {
    const P = K[s], lim = handLim(s, PH.day), got = []
    while (P.hand.length < lim && P.deck.length) { const n = P.deck.pop(); P.hand.push(n); got.push(n) }
    return got
  }
  const completerMain = () => {
    const s = K.side, P = K[s], got = remplirMain(s)
    const nf = s === 'G' && PH.day >= 20 ? got.filter(n => fuelOut(n, PH.day).length) : []
    ui.dlog = (got.length ? `${got.length} carte(s) tirée(s).` + (P.deck.length ? '' : ' La pioche est épuisée.') : 'Main déjà complète.')
      + (nf.length ? ` Pénurie de carburant (10.4) : carte(s) ${nf.join(', ')} — défaussez-la(les) sans repiocher, ou dépensez un dépôt / Fuel Priority.` : '')
    return got
  }
  const changerCamp = s => { K.side = s; K.hide = true; highlight(null); ui.dlog = `Main ${s === 'G' ? 'allemande' : 'alliée'} masquée : passez l’écran à son joueur puis « Montrer la main ».` }
  const defausserDeMain = n => {
    const P = K[K.side], c = CARD[n]; const i = P.hand.indexOf(n); if (i < 0) return
    P.hand.splice(i, 1); (c.prim ? P.disP : P.disS).push(n); if (ui.selCard === n) highlight(null)
    ui.dlog = `Carte ${n} défaussée → défausse ${c.prim ? 'principale' : 'supplémentaire'} (${SOLO ? '5.6' : '5.7'}).`
  }

  // ---------- surbrillance des unités activables par la carte cliquée ----------
  const actOf = n => (SOLO && !ASOLO && (CARD[n].gact || CARD[n].sf)) || CARD[n].act
  const matches = (a, f) => {
    if (!f || !f.sd) return false
    if (a.t === 'all') return true
    if (a.t === 'corps' || a.t === 'army') return a.co.includes(f.co)
    if (a.t === 'div') return a.dv.some(([co, dv]) => f.co === co && f.dv === dv) || (a.un || []).includes(f.un)
    return false
  }
  const highlight = n => {
    ui.selCard = n
    ui.actifsCarte = n == null ? [] : DATA.pieces.filter(p => { const st = S.find(q => q.id === p.id); return st.loc === 'map' && CARD[n].side === p.fm.sd && matches(actOf(n), p.fm) }).map(p => p.id)
    if (n == null) return
    const a = actOf(n), k = ui.actifsCarte.length
    ui.dlog = a.t === 'none' ? `Carte ${n} : ${a.lbl}, aucune formation à activer.`
      : `Carte ${n} : ${a.lbl} · ${k} unité(s) sur la carte` + (a.one ? ' · une seule formation au choix' : '') + (a.t === 'army' || a.t === 'all' ? ' · surbrillance de toutes les unités concernées' : '') + '.'
  }

  // ---------- cartes jouées sur la carte ----------
  /** Double-clic dans la main : la carte se pose sur la carte, au centre de la vue (x, y en coordonnées de carte). */
  const jouerCarte = (n, x, y) => {
    const P = K[K.side], i = P.hand.indexOf(n); if (i < 0) return
    if (K.hide) { ui.dlog = 'Montrez la main avant de jouer une carte.'; return }
    P.hand.splice(i, 1); const k = K.played.length
    K.played.push({ n, side: K.side, x: x - 125 + k * 30, y: y - 167 + k * 30, z: ++ui.topZ })
    highlight(n); ui.dlog = `Carte ${n} jouée sur la carte. Cliquez-la pour revoir ses unités, × pour la défausser.`
    if (SOLO) GS.played(n)
  }
  const defausserJouee = n => {
    const i = K.played.findIndex(c => c.n === n); if (i < 0) return
    const q = K.played.splice(i, 1)[0], c = CARD[n]
    ;(c.prim ? K[q.side].disP : K[q.side].disS).push(n); if (ui.selCard === n) highlight(null)
    ui.dlog = `Carte ${n} défaussée (${c.prim ? 'principale' : 'supplémentaire'}, 5.7).`
  }

  // ---------- séquence de jeu : jours, phases et impulsions ----------
  const PHN = PHASES
  const impSide = i => {
    if (ASOLO) return (PH.interd || PH.day === 16) ? (i % 2 ? 'A' : 'G') : (i % 2 ? 'G' : 'A')
    if (SOLO) return PH.interd ? (i % 2 ? 'A' : 'G') : (i % 2 ? 'G' : 'A')
    if (PH.day === 16) return i <= 3 ? 'G' : (i % 2 === 0 ? 'A' : 'G')   // 4.11
    if (PH.interd) return i % 2 === 1 ? 'A' : 'G'                         // 5.1 : 1re impulsion allemande sautée
    return i % 2 === 1 ? 'G' : 'A'
  }
  const note2 = m => { PH.log = m }
  /** Phases que les deux joueurs jouent l'un après l'autre, l'Allemand d'abord : mise en place, réserves, cartes, ravitaillement. */
  const phasePartagee = () => !SOLO && PH.ph < 3
  /** Camp du joueur actif, ou null quand personne n'agit (fin de journée). */
  const joueurActif = () => {
    if (!PH.day || PH.end || PH.ph === 4) return null
    if (PH.ph === 3) return impSide(PH.imp || 1)
    return SOLO ? PR.side : PH.actif || 'G'
  }
  /** Donne la main à un camp ; ses cartes restent masquées le temps de passer l'écran. */
  const donnerTour = s => {
    PH.actif = s; K.side = s; K.hide = true; highlight(null)
    ui.dlog = ''
  }
  const startImp = () => {
    const s = impSide(PH.imp); debloquer(); K.side = s; K.hide = true; highlight(null)
    const sp = PH.day === 16 && PH.imp <= 3 ? ' Règle 4.11 : pas de mouvement (sauf Reinforce Battle), attaques et avances seulement, un corps différent à chaque impulsion ; l’Allié ne joue aucune carte.' : ''
    note2(`Impulsion ${PH.imp} : ${s === 'G' ? 'l’Allemand' : 'l’Allié'} joue une carte de commande, puis complète sa main.${sp}`)
  }
  /** Conditions de victoire du scénario (chapitre 15). */
  const verdict = () => {
    if (SOLO) return GS.verdict()
    return verdict2J(SC, PH.day, PH.vp, DATA.cal[PH.day])
  }
  const enterPhase = () => {
    if (SOLO && GS.enter()) return
    const d = PH.day
    if (PH.ph === 0) {
      let n = 0; S.forEach(s => { if (s.loc === 'cal' && s.day === d) { s.loc = 'res'; s.arr = d; n++ } })
      const late = d >= 18 ? S.filter(s => s.loc === 'res' && s.day && s.day <= d - 2).length : 0
      note2(`${n} renfort(s) du ${d} passent en réserve.` + (late ? ` ${late} réserve(s) retardée(s) peuvent être déployées sans carte, l’Allemand en premier (11.3).` : '') + (PH.okw === d ? ' La réserve OKW arrive en réserve aujourd’hui.' : '')); return
    }
    if (PH.ph === 1) {
      const first = !PH.prepDay || PH.prepDay < d; let msg = ''
      if (first && PH.prepDay) msg = dayPrep(K, d); else msg = `Allemand : ${K.G.deck.length + K.G.hand.length} cartes en pioche · Allié : ${K.A.deck.length + K.A.hand.length}`
      PH.prepDay = d; remplirMain('G'); remplirMain('A')
      note2(`Paquets du ${d} préparés selon la séquence de jeu. ${msg}. Mains initiales tirées : ${K.G.hand.length} cartes allemandes, ${K.A.hand.length} alliées.`); return
    }
    if (PH.ph === 2) {
      if (d < 17) { note2('Pas de phase de ravitaillement le 16 décembre (17+) : toutes les unités sont ravitaillées.'); return }
      const nf = d >= 20 ? K.G.hand.filter(n => fuelOut(n, d).length) : []
      note2(`Vérifiez le ravitaillement ${d >= 19 ? 'des deux camps' : 'des unités alliées et des barrages'} (10.1-10.2).` + (d >= 20 ? (nf.length ? ` Pénurie de carburant : carte(s) ${nf.join(', ')} dans la main allemande (10.4).` : ' Aucune carte allemande sans carburant en main.') : '') + (d >= 21 ? ' L’Allié peut jouer Airpower pour une interdiction aérienne.' : '')); return
    }
    if (PH.ph === 3) { PH.imp = 0; note2(`${PH.interd ? 'L’Allié' : 'L’Allemand'} ouvre la phase de commandement. Cliquez « Première impulsion ».`); return }
    if (PH.ph === 4) {
      viderTasse(); const r = verdict(); PH.over = r.end ? r.txt : null
      note2(`Fin du ${d} : jetons remis dans la tasse. ${PH.vp} PV allemands. ` + (r.end ? `${r.txt}. ${r.rule || ''}` : 'Pas de décision ce jour, la partie continue.'))
    }
  }
  /** Bouton « Phase suivante » / « Impulsion suivante » / « Jour suivant ». */
  const suivant = () => {
    if (SOLO && (PH.ph === 3 || PH.pend)) { GS.next(); return }
    if (phasePartagee() && joueurActif() === 'G') { donnerTour('A'); return }
    if (PH.ph === 3) {
      const g = K.G, a = K.A, fini = !g.deck.length && !g.hand.length && !a.deck.length && !a.hand.length
      if (fini && PH.imp) { PH.ph = 4; enterPhase(); return }
      PH.imp++; startImp(); return
    }
    if (PH.ph === 4) {
      if (PH.over) { PH.end = true; note2(`${PH.over} · partie terminée avec ${PH.vp} PV allemands.`); return }
      PH.day++; PH.ph = 0; PH.imp = 0; PH.interd = false; if (SOLO) GS.newDay(); else donnerTour('G'); enterPhase(); return
    }
    PH.ph++; if (!SOLO) donnerTour(PH.ph === 3 ? impSide(1) : 'G'); enterPhase()
  }
  const interdiction = () => {
    PH.interd = true; const P = K.G, lost = pickRand(P.hand, 2); for (const n of lost) (CARD[n].prim ? P.disP : P.disS).push(n)
    note2(`Interdiction aérienne alliée (5.1) : ${lost.length ? `cartes allemandes ${lost.join(' et ')} défaussées au hasard` : 'la main allemande est vide (tirez-la d’abord)'}, la première impulsion allemande du jour est sautée.`)
  }
  const changerPV = k => { PH.vp = Math.max(0, PH.vp + k) }
  /** Réserve OKW (11.4) ; le solo allié a sa propre règle (9.8). */
  const libererOKW = () => {
    if (GS.okwrel) return GS.okwrel()
    const d = PH.day + 1; PH.okw = d; K.okwIn = d; S.forEach(s => { if (s.loc === 'okw') { s.loc = 'cal'; s.day = d } })
    note2(`Réserve OKW libérée : ses 8 unités sont placées sur le calendrier du ${d} décembre (${SOLO ? '7.4' : '11.4'}).`)
  }

  // ---------- nouvelle partie : mise en place du scénario ----------
  const newGame = () => {
    remplacer(S, init()); undo.length = 0; remplacer(K, initCards())
    remplacer(PH, { day: SCN.start, ph: -1, imp: 0, end: false, log: '', vp: SCN.vp0, okw: null, interd: false, prepDay: null, over: null, actif: 'G' })
    if (SOLO) GS.setup()
    else if (SC === '5') {                                    // 15.5 : début après la phase de ravitaillement du 22
      const A = K.A; A.avail.splice(A.avail.indexOf(13), 1)
      dayPrep(K, 22, { A: 7 }); A.disS.push(13); PH.prepDay = 22
      for (const s of ['G', 'A']) while (K[s].hand.length < 7 && K[s].deck.length) K[s].hand.push(K[s].deck.pop())
      const lost = pickRand(K.G.hand, 2); for (const n of lost) (CARD[n].prim ? K.G.disP : K.G.disS).push(n)
      PH.ph = 3; PH.interd = true
      PH.log = `Mise en place de Crisis at the Meuse : l’Allié a joué Airpower (interdiction) ; mains tirées, cartes allemandes ${lost.join(' et ')} défaussées. L’Allié joue la première impulsion.`
    } else {
      dayPrep(K, SCN.start); PH.prepDay = SCN.start
      PH.log = `Mise en place de ${SCN.name} (${SCN.start} décembre). L’Allemand vérifie sa mise en place, puis l’Allié ; la phase des réserves commence ensuite.`
    }
    K.side = SOLO ? PR.side : joueurActif(); K.hide = false; viderTasse(); ui.dlog = ''; highlight(null)
  }

  /** Une partie sauvegardée existe-t-elle pour ce mode, ce camp et ce scénario ? */
  const partieEnCours = (k, m, sd) => {
    try {
      const p = JSON.parse(stockage?.getItem(prefixe(m, sd) + k + '-phase'))
      return !!(p && (m === 'solo' ? (p.alog && p.alog.length > (k === '5' ? 1 : 0)) || p.ph >= 0 && k !== '5'
        : (p.actif === 'A' || p.ph >= 0 && !(k === '5' && p.ph === 3 && !p.imp) || p.day > DATA.scen[k].start || p.imp)))
    } catch { return false }
  }
  const phaseSauvee = (k, m, sd) => { try { return JSON.parse(stockage?.getItem(prefixe(m, sd) + k + '-phase')) } catch { return null } }
  const effacerSauvegarde = (k, m, sd) => { try { for (const x of ['phase', 'cards', 'pieces', 'chits']) stockage?.removeItem(prefixe(m, sd) + k + '-' + x) } catch { /* rien */ } }

  // ---------- branchement du moteur solo ----------
  let GS = {}
  const table = {
    PR, SOLO, ASOLO, DATA, SC, SCN, G, MW, MH, CARD, CH, IMGS, byId, PHN,
    S, K, PH, C, undo, ui,
    lvOf, imgOf, pname, center, hexAt, deplacer, versZone, deployer, vientDArriver, peutReplacer, replacer, annuler, debloquer, changerPas, estPontDetruit, rotationDe, viserPont, pontSuivant,
    viderTasse, caseJeton, piocherJeton, finCombat, remplirTasse,
    handLim, shuffle, pickRand, fuelOut, initCards, dayPrep, completerMain, changerCamp, defausserDeMain,
    actOf, matches, highlight, jouerCarte, defausserJouee,
    impSide, joueurActif, phasePartagee, note2, startImp, verdict, enterPhase, suivant, interdiction, changerPV, libererOKW, newGame,
    partieEnCours, phaseSauvee, effacerSauvegarde, sauver,
    /** Lien vers la caméra, posé par le store : centrer la vue sur un pion. */
    centrerSur: () => {},
    agrandir: img => { ui.agrandie = img },
    get GS() { return GS },
    /** Branche le moteur solo puis prépare la partie. */
    demarrer(fabriqueSolo) {
      if (SOLO && fabriqueSolo) GS = fabriqueSolo(table)
      if (!kOk || !phOk) newGame()
      if (!K.played) K.played = []
    },
  }
  return table
}

/** Victoire dans les scénarios à deux joueurs (chapitre 15). */
export function verdict2J(sc, d, v, c) {
  const calCheck = () => c.vp ? (v < c.vp[0] ? `Victoire ${c.vp[1]} alliée` : (d === 29 ? v >= c.vp[2] : v > c.vp[2]) ? `Victoire ${c.vp[3]} allemande` : null) : null
  if (sc === '1') return { end: true, txt: v >= 8 ? 'Victoire tactique allemande' : 'Victoire tactique alliée', rule: '8 PV ou plus : victoire tactique allemande (15.1).' }
  if (sc === '2') {
    if (d < 18) return { end: false }
    return { end: true, txt: v >= 26 ? 'Victoire opérationnelle allemande' : v >= 18 ? 'Victoire tactique allemande' : v >= 11 ? 'Victoire tactique alliée' : 'Victoire opérationnelle alliée', rule: '26 PV et plus : opérationnelle allemande · 18 à 25 : tactique allemande · 11 à 17 : tactique alliée · 10 ou moins : opérationnelle alliée (15.2).' }
  }
  if (sc === '3') {
    if (d === 20) { const r = calCheck(); return r ? { end: true, txt: r, rule: 'Seuils du calendrier du 20 (15.3).' } : { end: false } }
    if (d < 21) return { end: false }
    const t = v >= 50 ? 'Victoire stratégique allemande' : v >= 43 ? 'Victoire opérationnelle allemande' : v >= 36 ? 'Victoire tactique allemande' : v >= 33 ? 'Match nul' : v >= 26 ? 'Victoire tactique alliée' : v >= 21 ? 'Victoire opérationnelle alliée' : 'Victoire stratégique alliée'
    return { end: true, txt: t, rule: 'Table du 21 décembre (15.3).' }
  }
  if (sc === '4') {
    if (d < 20) return { end: false }
    const r = calCheck(); if (r) return { end: true, txt: r, rule: 'Seuils du calendrier (15.4).' }
    return d >= 29 ? { end: true, txt: 'Victoire tactique alliée', rule: 'Calendrier du 29.' } : { end: false }
  }
  if (sc === '5') {
    if (v >= 35) return { end: true, txt: 'Victoire opérationnelle allemande', rule: '35 PV ou plus (15.5).' }
    if (d >= 24 && v <= 15) return { end: true, txt: 'Victoire opérationnelle alliée', rule: '15 PV ou moins à partir du 24 (15.5).' }
    if (d >= 28) return { end: true, txt: v >= 25 ? 'Victoire tactique allemande' : v >= 21 ? 'Match nul' : 'Victoire tactique alliée', rule: '25 PV et plus : tactique allemande · 21 à 24 : match nul · 20 ou moins : tactique alliée (15.5).' }
    return { end: false }
  }
  return { end: false }
}
