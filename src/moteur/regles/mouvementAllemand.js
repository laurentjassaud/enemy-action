// Méthodes de mouvement de l'IA allemande (Allied Solo, 9.2) : pour une unité et une méthode, le trajet à suivre.
// Fonctions sans effet sur l'état ; chacune renvoie {l: hex traversés, txt}, {reste: 1, txt} quand l'unité a fini sans bouger, ou null.
import { distance, doubles } from '../../lib/hex.js'
import * as T from './terrain.js'
import { hvG, fleches } from './carteAllemande.js'
import { force, meca } from './situation.js'

const { HEX, TOUS, vois } = T
/**
 * @typedef {{infanterie:(u)=>boolean, objectif:(u)=>{hex:string,dir:string}|null, armee:(u)=>number, detachements:boolean, meuse:boolean,
 *   sorties:string[], reserves:Object[], restants:Object[], corps:(u)=>string|null}} Contexte
 *   reserves = réserves actives ; restants = unités actives de la carte pas encore déplacées ; corps = hex de l'objectif de corps
 */
const parCles = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return 0 }
export const trier = (l, cle) => l.map(x => [cle(x), x]).sort((a, b) => parCles(a[0], b[0])).map(x => x[1])
/** Départage (9.22) : près de l'objectif, puis le plus loin dans la direction du marqueur, puis au nord. */
export const departage = o => h => { const [x, y] = doubles(h); return [o ? distance(h, o.hex) : 0, o?.dir === 'N' ? y : o?.dir === 'S' ? -y : x, y, x] }
export const pvAllie = (s, h) => !!HEX[h].pv && s.ville(h) === 'A'
const presAllie = (s, h) => vois(h).some(v => s.pile('A', v).length)
const encercles = s => [...s.occ('A').keys()].filter(h => s.encercle(h))

// ---------- restrictions (9.21) ----------
const SENSIBLES = TOUS.filter(h => T.estVille(h) || HEX[h].ww)
/** Bourgs, villes et hex du Westwall allemands, vides et rejoints par le ravitaillement allié. */
export const exposes = s => s.memo('exposes', () => new Set(SENSIBLES.filter(h => s.vide(h) && (!T.estVille(h) || s.ville(h) === 'G') && s.ravitaille('A', h))))
/** Contrôle b, c et d hex par hex : l'unité s'arrête là où repartir romprait un encerclement ou ouvrirait un bourg ou le Westwall. */
export function gardien(s, u) {
  const etats = new Map()
  const etat = l => {
    const h = l.at(-1), pris = l.filter(x => T.estVille(x) && s.ville(x) === 'A'), k = h + '|' + pris; let e = etats.get(k)
    if (!e) {
      const x = h === u.hex ? s : s.avec(u, h); if (pris.length) x.e = { ...x.e, villes: { ...x.e.villes, ...Object.fromEntries(pris.map(p => [p, 'G'])) } }
      e = { enc: new Set(encercles(x)), get exp() { return exposes(x) } }; etats.set(k, e)
    }
    return e
  }
  /** Premier indice du trajet auquel un pas est interdit, ou -1. */
  return l => {
    for (let i = 1; i < l.length; i++) {
      const a = etat(l.slice(0, i)), b = etat(l.slice(0, i + 1))
      for (const h of a.enc) if (!b.enc.has(h)) return i
      for (const h of b.exp) if (!a.exp.has(h)) return i
    }
    return -1
  }
}
/** Hex à PV faiblement tenus dont l'unité ne doit pas s'éloigner (9.21a). */
const pvGardes = (s, u) => vois(u.hex).filter(h => HEX[h].pv && s.pile('A', h).length && force(s.pile('A', h)) <= (T.estCite(h) ? 3 : 5))
export const trajet = (s, u, h, ctx) => ctx.detachements ? s.cheminParValeur(u, h, hvG) : s.chemin(u, h)

/** Choisit la meilleure destination permise, puis applique les ajustements tactiques au contact d'un Allié (9.24). */
function choisir(s, u, hs, ctx, { cle = () => [], ajuste = false, garde = null, libre = false } = {}) {
  const o = ctx.objectif(u), dep = departage(o), pv = libre ? [] : pvGardes(s, u), controle = libre ? () => -1 : ctx.gardien(s, u)
  const permis = h => { if (!s.place(u, h) || !pv.every(x => distance(x, h) === 1)) return null; const l = trajet(s, u, h, ctx); return controle(l) < 0 ? l : null }
  for (const h of trier(hs, h => [...cle(h), ...dep(h)])) {
    const l = permis(h); if (!l) continue
    if (!ajuste) return l
    const X = vois(h).filter(v => s.pile('A', v).length); if (!X.length) return l
    const pris = x => s.pile('G', x).some(q => q.id !== u.id) ? 1 : 0, riv = x => { const a = vois(x).filter(v => X.includes(v)); return a.length && a.every(v => T.estRiviere(x, v)) ? 1 : 0 }
    const rg = [pris(h), riv(h)]; if (!rg[0] && !rg[1]) return l
    const mieux = trier([...s.atteint(u).keys()].filter(x => vois(x).some(v => X.includes(v)) && parCles([pris(x), riv(x)], rg) < 0 && (!garde || garde(x))), x => [pris(x), riv(x), ...dep(x)])
    for (const x of mieux) { const l2 = permis(x); if (l2) return l2 }
    return l
  }
  return null
}

// ---------- méthodes 1 à 9 ----------
const sortir = (s, u, ctx) => {   // 1a
  if (u.sup) return null
  const m = s.atteint(u), z = s.zoc('A'), l = ctx.sorties.filter(h => !z.has(h) && (h === u.hex || (m.has(h) && !m.get(h).fin && m.get(h).pm + 1 <= u.mv)))
  if (!l.length) return null
  const h = trier(l, h => [h === u.hex ? 0 : m.get(h).pm])[0]
  return { l: h === u.hex ? [h] : trajet(s, u, h, ctx), sort: 1, txt: `sort de la carte par ${h}` }
}
const meuse = (s, u, ctx) => {   // 1b
  if (ctx.meuse) return null
  const m = s.atteint(u), l = choisir(s, u, [...m.keys()].filter(T.bordeMeuse), ctx, { libre: true }); if (!l) return null
  const h = l.at(-1), p = m.get(h); if (p.fin || s.zoc('A').has(h)) return { l, txt: `atteint la Meuse en ${h}` }
  const suite = suivreFleches(s, u, ctx, { l: s.chemin(u, h), d: p.pm, partiel: true, libre: true })
  return { l: suite || l, txt: `atteint la Meuse en ${h}` }
}
const pvVide = (s, u, ctx) => {   // 1c
  const ici = HEX[u.hex].pv && s.joint('A', u.hex) ? HEX[u.hex].pv : 0
  const l = choisir(s, u, [...s.atteint(u).keys()].filter(h => pvAllie(s, h) && s.vide(h) && HEX[h].pv > ici), ctx, { libre: true })
  return l && { l, txt: 'occupe l’hex à PV' }
}
const plusPres = (s, u, ctx) => { const o = ctx.objectif(u); return o ? [...s.atteint(u).keys()].filter(h => distance(h, o.hex) < distance(u.hex, o.hex)) : [] }
const objectifEtPV = (s, u, ctx) => {   // 2
  const l = choisir(s, u, plusPres(s, u, ctx).filter(h => vois(h).some(v => pvAllie(s, v))), ctx, { ajuste: true })
  return l && { l, txt: 'approche d’un hex à PV' }
}
const encercler = (s, u, ctx) => {   // 3
  if (u.f < 0) return null
  const m = [...s.atteint(u).keys()], sans = s.sans(u.id)
  for (const x of encercles(s)) if (distance(x, u.hex) > 1 && distance(x, u.hex) <= 2 && !sans.encercle(x)) {
    const l = choisir(s, u, m.filter(h => distance(h, x) === 1), ctx); return l && { l, txt: `se rapproche de l’Allié encerclé en ${x}` }
  }
  const causes = new Map()
  for (const x of s.occ('A').keys()) {
    if (distance(x, u.hex) > u.mv + 2 || s.encercle(x) || vois(x).length < 6) continue
    for (const h of m) if (distance(h, x) <= 2 && s.avec(u, h).encercle(x)) causes.set(h, [...(causes.get(h) || []), x])
  }
  if (!causes.size) return null
  const l = choisir(s, u, [...causes.keys()], ctx, { ajuste: true, garde: h => causes.has(h), cle: h => { const y = s.avec(u, h); return [causes.get(h).some(x => !y.ravitaille('A', x)) ? 0 : 1] } })
  return l && { l, txt: `encercle ${(causes.get(l.at(-1)) || []).join(' et ')}` }
}
const ouvrirRavitaillement = (s, u, ctx) => {   // 4
  const sans = s.u.filter(q => q.sd === 'G' && q.id !== u.id && q.mv && !s.ravitaille('G', q.hex)); if (!sans.length) return null
  const gain = new Map(); for (const h of s.atteint(u).keys()) if (s.zoc('A').has(h)) { const x = s.avec(u, h), n = sans.filter(q => x.ravitaille('G', q.hex)).length; if (n) gain.set(h, n) }
  const l = choisir(s, u, [...gain.keys()], ctx, { cle: h => [-gain.get(h)] }); return l && { l, txt: 'rouvre une ligne de ravitaillement' }
}
const presPV = (s, u, ctx) => {   // 5
  const ici = vois(u.hex).filter(v => pvAllie(s, v))
  const hs = (ici.length ? plusPres(s, u, ctx) : [...s.atteint(u).keys()]).filter(h => vois(h).some(v => pvAllie(s, v) && !ici.includes(v)))
  const l = choisir(s, u, hs, ctx, { ajuste: true }); return l && { l, txt: 'se place au contact d’un hex à PV' }
}
const bourgVide = (s, u, ctx) => {   // 6
  const l = choisir(s, u, [...s.atteint(u).keys()].filter(h => T.estVille(h) && s.vide(h) && (s.ville(h) === 'A' || s.ravitaille('A', h))), ctx)
  return l && { l, txt: 'occupe le bourg' }
}
const contactAllie = (s, u, ctx) => {   // 7
  const inf = x => vois(x).flatMap(v => s.pile('G', v)).filter(q => q.f > 0 && ctx.infanterie(q))
  const X = h => vois(h).filter(v => s.pile('A', v).length || (T.estVille(v) && s.ville(v) === 'A'))
  if (u.f > 0 && X(u.hex).some(x => inf(x).every(q => q.id === u.id))) return { reste: 1, txt: 'reste au contact, seule infanterie face à l’Allié' }
  const libres = new Set([...new Set([...s.atteint(u).keys()].flatMap(X))].filter(x => !inf(x).length))
  const l = choisir(s, u, [...s.atteint(u).keys()].filter(h => vois(h).some(v => libres.has(v))), ctx, { ajuste: true }); return l && { l, txt: 'va au contact de l’Allié' }
}
const bourgBlinde = (s, u, ctx) => {   // 8
  const blindes = h => { const l = s.pile('G', h).filter(q => q.id !== u.id); return T.estVille(h) && l.length > 0 && l.every(q => q.t === 'a' || q.t === 'c') && s.joint('A', h) }
  if (blindes(u.hex)) return { reste: 1, txt: 'reste avec les blindés dans le bourg' }
  const l = choisir(s, u, [...s.atteint(u).keys()].filter(blindes), ctx); return l && { l, txt: 'rejoint les blindés dans le bourg' }
}
/** Un Allié est-il à portée du détachement ? */
export const menace = (s, h) => s.memo('menace' + h, () => s.u.some(q => q.sd === 'A' && distance(q.hex, h) <= q.mv + 1 && (distance(q.hex, h) === 1 || vois(h).some(v => s.atteint(q).has(v)))))
const relever = (s, u, ctx) => {   // 9
  const l = choisir(s, u, [...s.atteint(u).keys()].filter(h => s.e.detach.has(h) && s.ravitaille('G', h) && menace(s, h)), ctx, { cle: h => [presAllie(s, h) ? 0 : 1] })
  return l && { l, txt: 'relève le détachement' }
}

// ---------- méthode 10 : flèches ----------
/** Trajet le long des flèches qui consomme toute l'allocation, prolongé dès le 17 ; null si l'unité ne peut pas la dépenser. */
export function suivreFleches(s, u, ctx, { l = [u.hex], d = 0, partiel = false, libre = false } = {}) {
  const z = u.libre ? new Set() : s.zoc('A'), arm = ctx.armee(u), controle = libre ? () => -1 : ctx.gardien(s, u)
  const pas = (q, depart, total, filtre) => {
    const h = l.at(-1), n = s.suites(q, h, depart)
    const [a, b] = fleches(h, arm, s.e.detruits).map(dir => {
      const v = dir && T.versDir(h, dir), x = v && !l.includes(v) && n.find(y => y.v === v); if (!x || !filtre(h, v) || controle([...l, v]) >= 0) return null
      const arret = x.fin || z.has(v); return { ...x, arret, mauvais: (arret && x.c < total) || ((arret || x.c >= total) && presAllie(s, v)) }
    })
    return a && !a.mauvais ? a : b && !b.mauvais ? b : a || b
  }
  while (d < u.mv) {
    const x = pas(u, d, u.mv, () => true); if (!x) return partiel ? l : null
    l = [...l, x.v]; d = x.c; if (x.arret && d < u.mv) return partiel ? l : null
  }
  let fin = l.length
  if (s.e.jour >= 17 && !partiel && !presAllie(s, l.at(-1)) && !(l.length === 2 && s.gue(l[0], l[1]))) {
    const mv = meca(u) ? u.mv : 2, q = { ...u, hex: null, mv, libre: false }
    for (let e = 0; e < mv;) {
      const x = pas(q, e, mv, (h, v) => !presAllie(s, v) && !(T.estVille(v) && s.ville(v) === 'A') && !(T.estPont(h, v) && s.pontDe(h, v) === 'A')); if (!x) break
      l = [...l, x.v]; e = x.c; if (x.arret) break
    }
  }
  while (l.length > fin && !s.place(u, l.at(-1))) l = l.slice(0, -1)
  return s.place(u, l.at(-1)) && (libre || pvGardes(s, u).every(x => distance(x, l.at(-1)) === 1)) ? l : partiel ? l.slice(0, 1) : null
}
// ---------- méthodes 11 à 13 ----------
const versObjectif = (s, u, ctx) => {   // 11
  const hs = plusPres(s, u, ctx); if (!hs.length) return null
  const fort = x => s.memo('fort' + u.id + x, () => {
    const us = new Map([u, ...s.u.filter(q => q.sd === 'G' && !q.disp && !q.oof && distance(q.hex, x) === 1), ...ctx.restants.filter(q => s.procheUnite(q, x))].map(q => [q.id, q]))
    return force([...us.values(), ...ctx.reserves]) >= 3 * Math.max(1, force(s.pile('A', x)))
  })
  const forts = hs.filter(h => vois(h).some(v => s.pile('A', v).length && fort(v)))
  const l = (forts.length && choisir(s, u, forts, ctx, { ajuste: true })) || choisir(s, u, hs, ctx, { ajuste: true })
  return l && { l, txt: 'avance vers l’objectif' }
}
const infiltrer = (s, u, ctx) => {   // 12
  const o = ctx.objectif(u); if (!o || u.f < 0 || u.sup || ctx.infiltre || !ctx.restants.some(q => q.id !== u.id && q.hex === u.hex && q.f > 0)) return null
  const hs = vois(u.hex).filter(v => !s.pile('A', v).length && !s.e.barrages.has(v) && s.place(u, v) && distance(v, o.hex) < distance(u.hex, o.hex)
    && !(meca(u) && (T.estRiviere(u.hex, v) || HEX[v].t === 'F')) && !(s.gue(u.hex, v) && s.e.traverses.has(T.cote(u.hex, v))))
  const controle = ctx.gardien(s, u), pv = pvGardes(s, u), h = trier(hs, departage(o)).find(v => controle([u.hex, v]) < 0 && pv.every(p => distance(p, v) === 1))
  return h ? { l: [u.hex, h], infiltre: 1, txt: 's’infiltre' } : null
}
const auContact = (s, u, ctx) => {   // 13
  if (presAllie(s, u.hex)) return null
  const l = choisir(s, u, [...s.atteint(u).keys()].filter(h => presAllie(s, h)), ctx, { ajuste: true }); return l && { l, txt: 'va au contact de l’Allié' }
}

// ---------- objectif de corps (9.23) et unités mal ravitaillées (9.25) ----------
const versCorps = (s, u, ctx) => {
  const but = ctx.corps(u), est = h => -doubles(h)[0], cibles = [...s.occ('A').keys()].filter(h => distance(h, but) <= 3); if (!cibles.length) return null
  const x = trier(cibles, h => [distance(h, u.hex), est(h)])[0]; if (distance(x, u.hex) === 1) return { reste: 1, txt: `reste au contact de ${x}` }
  const hs = [...s.atteint(u).keys()].filter(h => s.place(u, h)), pres = hs.filter(h => distance(h, x) === 1), m = s.atteint(u)
  const h = pres.length ? trier(pres, h => [s.avec(u, h).encercle(x) ? 0 : 1, s.pile('G', h).length ? 1 : 0, T.estRiviere(h, x) ? 1 : 0, est(h)])[0]
    : trier(hs.filter(h => distance(h, x) < distance(u.hex, x)), h => [distance(h, x), m.get(h).pm, est(h)])[0]
  return h ? { l: trajet(s, u, h, ctx), txt: `marche sur ${x}, objectif de corps` } : null
}
const versRavitaillement = (s, u, ctx) => {
  if (s.ravitaille('G', u.hex)) return null
  const m = s.atteint(u), hs = [...m.keys()].filter(h => s.place(u, h)), ok = hs.filter(h => s.avec(u, h).ravitaille('G', h)); let h
  if (ok.length) h = trier(ok, h => [distance(h, u.hex), m.get(h).pm, ...departage(ctx.objectif(u))(h)])[0]
  else { const rav = TOUS.filter(h => s.ravitaille('G', h)), d = h => Math.min(...rav.map(r => distance(r, h))), ici = d(u.hex); h = trier(hs.filter(h => d(h) < ici), h => [d(h), m.get(h).pm])[0] }
  return h ? { l: trajet(s, u, h, ctx), txt: 'cherche le ravitaillement' } : null
}

/** Les méthodes dans l'ordre : [numéro, sens de l'ordre des unités (1 croissant, −1 décroissant), fonction]. */
export const METHODES = [['corps', 1, versCorps], ['1a', 1, sortir], ['1b', 1, meuse], ['1c', -1, pvVide], ['2', 1, objectifEtPV], ['3', -1, encercler], ['4', -1, ouvrirRavitaillement],
  ['5', 1, presPV], ['6', -1, bourgVide], ['7', -1, contactAllie], ['8', -1, bourgBlinde], ['9', -1, relever],
  ['10', 1, (s, u, ctx) => {   // 10 à 13, une unité à la fois
    const l = suivreFleches(s, u, ctx); if (l && l.length > 1) return { l, num: 10, txt: 'suit les flèches' }
    for (const [n, f] of [[11, versObjectif], [12, infiltrer], [13, auContact]]) { const r = f(s, u, ctx); if (r) return { num: n, ...r } }
    return null
  }], ['rav', 1, versRavitaillement]]
/** L'unité est-elle concernée par la méthode ? `a7` : la 7e Armée ne joue plus que les méthodes 1 à 9 (9.15). */
export function concernee(k, u, s, ctx, { sansDetachements, a7 }) {
  if (ctx.corps(u)) return k === 'corps'
  if (k === 'corps') return false
  if (u.sup) return k === 'rav' || k === '1b' || k === '1c'
  if (k === 'rav') return false
  if (k === '4') return s.e.jour >= 19
  if (k === '9') return s.e.jour >= 18 && !sansDetachements && ctx.infanterie(u)
  if ('5678'.includes(k)) return ctx.infanterie(u)
  return !(k === '10' && a7(u))
}
