// Situation tactique : une photo des unités et des marqueurs, sur laquelle se posent les questions des règles
// (zones de contrôle, communication, ravitaillement, mouvement, encerclement, brèche). Rien n'y est modifié :
// `avec` et `sans` donnent la situation qu'on aurait en déplaçant ou en retirant une unité.
import { distance } from '../../lib/hex.js'
import * as T from './terrain.js'

const { HEX, TOUS, vois, cote, estRiviere, aRoute, estPont, estVille, estCite } = T
export const autre = sd => sd === 'A' ? 'G' : 'A'
export const meca = u => u.t !== 'i'
export const force = us => us.reduce((n, u) => n + Math.abs(u.f), 0)
export const pas = us => us.reduce((n, u) => n + u.pas, 0)

/**
 * @typedef {{id:string, sd:'A'|'G', hex:string, f:number, t:string, mv:number, q:string, pas:number, sel:number,
 *   co:string, dv:string, un:string, disp:boolean, sup:number, oof:boolean, libre?:boolean}} Unite  f négatif = force entre crochets ;
 *   libre = ignore les zones de contrôle en se déplaçant (Peiper le 17, 150e brigade le 18)
 * @typedef {{jour:number, ip:{A:Set,G:Set}, barrages:Set, detruits:Set, villes:Object, ponts:Object, traverses:Set, xxx:boolean,
 *   as?:boolean, detach?:Set, detZoc?:boolean, coupes?:Set}} Etat  as = règles Allied Solo ; detach = détachements allemands, detZoc = ils
 *   exercent une ZOC (15.21) ; coupes = sorties de carte perdues par le ravitaillement allié (13.14)
 */
export class Situation {
  /** @param {Unite[]} unites @param {Etat} etat */
  constructor(unites, etat) { this.u = unites; this.e = etat; this.c = new Map() }
  /** Résultat gardé pour la durée de la photo. */
  memo(k, f) { if (!this.c.has(k)) this.c.set(k, f()); return this.c.get(k) }
  avec(u, hex) { return new Situation([...this.u.filter(q => q.id !== u.id), { ...u, hex }], this.e) }
  sans(...ids) { return new Situation(this.u.filter(q => !ids.includes(q.id)), this.e) }

  // ---------- occupation et contrôle (12.0) ----------
  occ(sd) { return this.memo('occ' + sd, () => { const m = new Map(); for (const u of this.u) if (u.sd === sd) m.set(u.hex, [...(m.get(u.hex) || []), u]); return m }) }
  pile(sd, h) { return this.occ(sd).get(h) || [] }
  vide(h) { return !this.pile('A', h).length && !this.pile('G', h).length }
  /** Une pile exerce-t-elle une ZOC depuis cet hex ? */
  exerce(us, h, sd) {
    const l = us.filter(u => !u.disp && u.sup < 3)
    return l.some(u => u.f > 0) || l.length > 1 || (l.length === 1 && l[0].f !== 0 && (estVille(h) || (sd === 'G' && !!HEX[h]?.ww)))
  }
  zoc(sd) { return this.memo('zoc' + sd, () => { const s = new Set(); for (const [h, us] of this.occ(sd)) if (this.exerce(us, h, sd)) for (const v of vois(h)) s.add(v)
    if (sd === 'G' && this.e.detZoc) for (const h of this.e.detach) for (const v of vois(h)) s.add(v)
    return s }) }
  /** ZOC exercée par des unités ravitaillées. */
  zocRavitaillee(sd) { return this.memo('zocr' + sd, () => { const s = new Set(); for (const [h, us] of this.occ(sd)) if (us.some(u => !u.sup) && this.exerce(us, h, sd)) for (const v of vois(h)) s.add(v); return s }) }

  // ---------- propriété des bourgs et des ponts (16.0) ----------
  ville(h) { return estVille(h) ? this.e.villes[h] || T.proprietaireInitial(h) : null }
  pontIntact(a, b) { return estPont(a, b) && !this.e.detruits.has(cote(a, b)) }
  pontDe(a, b) { const k = cote(a, b); return this.e.ponts[k] || (T.PONTS_G.has(k) ? 'G' : 'A') }
  /** Route continue entre deux hex adjacents (le pont éventuel est intact). */
  route(a, b) { return aRoute(a, b) && (!estRiviere(a, b) || this.pontIntact(a, b)) }
  /** Rivière sans pont utilisable. */
  gue(a, b) { return estRiviere(a, b) && !this.pontIntact(a, b) }

  // ---------- communication et ravitaillement (14.0) ----------
  /** Hex par lequel une ligne du camp `sd` peut passer ; `res` : ravitaillement de réserve, jamais dans une ZOC ennemie (13.3 AS). */
  passe(sd, h, res) {
    const e = autre(sd)
    if (this.pile(e, h).length || (estVille(h) && this.ville(h) === e)) return false
    return (!res && !!this.pile(sd, h).length) || !this.zoc(e).has(h)
  }
  reseauCom(sd) {
    return this.memo('com' + sd, () => {
      const bord = sd === 'A' ? T.bordAllie : T.bordAllemand, s = new Set(TOUS.filter(h => bord(h) && this.passe(sd, h))), f = [...s]
      while (f.length) for (const v of vois(f.pop())) if (!s.has(v) && this.passe(sd, v)) { s.add(v); f.push(v) }
      return s
    })
  }
  enCom(sd, h) { const s = this.reseauCom(sd); return s.has(h) || (sd === 'A' ? T.bordAllie(h) : T.bordAllemand(h)) || vois(h).some(v => s.has(v)) }
  passeRav(sd, h, res) { return this.passe(sd, h, res) && !(this.e.as && sd === 'G' && this.e.barrages.has(h)) && !(sd === 'A' && HEX[h].ww && !this.pile('A', h).length) }
  /** Traversée d'un côté par le ravitaillement : ni pont ennemi, ni rivière sans pont. */
  coteRav(sd, a, b) { return !estRiviere(a, b) || (this.pontIntact(a, b) && this.pontDe(a, b) === sd) }
  /** Têtes de ravitaillement : hex reliés par route à une sortie de carte amie (14.2). */
  tetes(sd, res) {
    return this.memo('tetes' + sd + (res ? '*' : ''), () => {
      const s = new Set(T.sorties(sd).filter(h => !(sd === 'A' && this.e.coupes?.has(h)) && this.passeRav(sd, h, res))), f = [...s]
      while (f.length) { const h = f.pop(); for (const v of vois(h)) if (!s.has(v) && aRoute(h, v) && this.passeRav(sd, v, res) && this.coteRav(sd, h, v)) { s.add(v); f.push(v) } }
      return s
    })
  }
  ravitaille(sd, h, res) {
    return this.memo('rav' + sd + h + (res ? '*' : ''), () => {
      if (sd === 'A' ? T.bordAllie(h) : T.bordAllemand(h)) return true
      const t = this.tetes(sd, res); if (t.has(h)) return true
      if (vois(h).some(v => this.gue(h, v) && t.has(v))) return true
      let f = [h]; const vu = new Set(f)
      for (let n = 0; n < 4; n++) {
        const g = []
        for (const x of f) for (const v of vois(x)) if (!vu.has(v) && this.passeRav(sd, v, res) && this.coteRav(sd, x, v)) { if (t.has(v)) return true; vu.add(v); g.push(v) }
        f = g
      }
      return false
    })
  }
  /** Une unité du camp `sd` placée dans l'hex, à la place de l'ennemi éventuel, serait-elle ravitaillée ? (15.51 AS) */
  joint(sd, h) { return this.memo('joint' + sd + h, () => { const l = this.pile(autre(sd), h); return (l.length ? this.sans(...l.map(u => u.id)) : this).ravitaille(sd, h) }) }

  // ---------- empilement et mouvement (11.0) ----------
  place(u, h) { const l = this.pile(u.sd, h).filter(q => q.id !== u.id); return l.length < 3 && pas(l) + u.pas <= 6 }
  /**
   * Hex voisins où l'unité peut entrer depuis `h` après `d` PM : coût total et arrêt obligatoire. Depuis son hex de départ
   * elle peut toujours entrer dans un hex, même trop cher (11.0).
   */
  suites(u, h, d, opt = {}) {
    const e = autre(u.sd), z = u.libre ? AUCUN : this.zoc(e), m = meca(u), dep = h === u.hex, as = this.e.as, out = []
    const entre = h => {
      if (this.pile(e, h).length) return false
      if (u.sup >= 3 && ((estVille(h) && this.ville(h) === e) || (u.sd === 'A' && HEX[h].ww && !this.pile('A', h).length))) return false
      if (u.sd === 'G' && (this.e.barrages.has(h) || (!as && this.e.jour < 20 && !T.zoneArmee(u.co, h)))) return false
      return !(u.co === 'XXX' && !this.e.xxx && u.un !== '29A' && !T.ouestMeuse(h))
    }
    for (const v of vois(h)) {
      if (!entre(v)) continue
      if (z.has(h) && z.has(v) && !(dep && opt.sansZoc1)) continue
      const gue = this.gue(h, v)
      if ((gue || (estRiviere(h, v) && z.has(v))) && this.e.traverses.has(cote(h, v))) continue
      let c, fin = false
      if (gue) { if (!dep) continue; c = u.mv; fin = true }
      else {
        c = d + (this.route(h, v) ? 1 : T.coutTerrain(v, m)) + (z.has(h) ? 1 : 0)
        if (c > u.mv) { if (!dep) continue; c = u.mv; fin = true }
      }
      if (as) fin = fin || (u.sd === 'G' ? this.pres(v, this.e.barrages, true) : this.pres(v, this.e.detach))
      out.push({ v, c, fin })
    }
    return out
  }
  /** Un hex de l'ensemble est-il voisin de `h` (et relié à lui par route) ? */
  pres(h, l, route) { return !!l?.size && vois(h).some(v => l.has(v) && (!route || this.route(h, v))) }
  /**
   * Hex que l'unité peut atteindre en un mouvement, avec leur coût et l'hex d'où elle y entre.
   * @param {{sansZoc1?:boolean}} opt  sansZoc1 : ignorer les ZOC pour le premier hex (Repli sous le feu)
   */
  atteint(u, opt = {}) {
    return this.memo('mv' + u.id + (opt.sansZoc1 ? '*' : ''), () => {
      const out = new Map(), z = u.libre ? AUCUN : this.zoc(autre(u.sd)), m = meca(u)
      if (u.disp || u.oof || !u.mv || (u.sup >= 3 && (m || z.has(u.hex)))) return out
      const unHex = (u.sup >= 2 && m) || u.sup >= 3 || (this.e.jour === 16 && u.sd === 'A' && !m)
      const best = new Map([[u.hex, 0]]), f = [[0, u.hex]]
      while (f.length) {
        let k = 0; for (let i = 1; i < f.length; i++) if (f[i][0] < f[k][0]) k = i
        const [d, h] = f.splice(k, 1)[0]; if (d > best.get(h)) continue
        if (h !== u.hex && (z.has(h) || unHex || out.get(h)?.fin)) continue
        for (const { v, c, fin } of this.suites(u, h, d, opt)) if (c < (best.get(v) ?? 99)) { best.set(v, c); out.set(v, { pm: c, de: h, fin }); f.push([c, v]) }
      }
      out.delete(u.hex); return out
    })
  }
  /** Itinéraire jusqu'à `h` qui passe par les hex dont la somme des valeurs `val` est la plus forte (15.1 AS). */
  cheminParValeur(u, h, val) {
    const z = u.libre ? AUCUN : this.zoc(autre(u.sd)), m = this.atteint(u); let best = null
    const suivre = (x, d, l, v, arret) => {
      if (x === h) { if (!best || v > best.v || (v === best.v && l.length < best.l.length)) best = { v, l }; return }
      if (arret) return
      for (const n of this.suites(u, x, d)) if (m.has(n.v) && !l.includes(n.v) && distance(n.v, h) <= u.mv - n.c) suivre(n.v, n.c, [...l, n.v], v + (n.v === h ? 0 : val(n.v)), n.fin || z.has(n.v))
    }
    suivre(u.hex, 0, [u.hex], 0, false); return best?.l || this.chemin(u, h)
  }
  /** Chemin de l'hex de départ à `h`, d'après `atteint`. */
  chemin(u, h, opt) { const m = this.atteint(u, opt), l = [h]; while (l[0] !== u.hex) l.unshift(m.get(l[0]).de); return l }
  peutAller(u, h, opt) { return this.atteint(u, opt).has(h) && this.place(u, h) }
  /** L'unité peut-elle atteindre un hex adjacent à la cible, ou y est-elle déjà ? (10.3) */
  procheUnite(u, cible) { return distance(u.hex, cible) === 1 || (distance(u.hex, cible) <= u.mv + 1 && vois(cible).some(v => this.peutAller(u, v))) }
  /** Unités allemandes capables d'atteindre un hex vide ou tenu par elles. Un barrage peut être atteint, pas traversé (9.42). */
  allemandsProches(h) {
    return this.memo('gp' + h, () => this.occ('G').size ? this.u.filter(u => u.sd === 'G' && distance(u.hex, h) <= Math.max(1, u.mv) && (
      this.atteint(u).has(h) || (this.e.barrages.has(h) && this.entreBarrage(u, h)))) : [])
  }
  entreBarrage(u, h) { const m = this.atteint(u); return vois(h).some(v => (v === u.hex && u.mv > 0 && !u.disp && !u.oof) || (m.get(v) && !this.zoc('A').has(v) && m.get(v).pm + (this.route(v, h) ? 1 : T.coutTerrain(h, meca(u))) <= u.mv)) }
  /** Unités allemandes proches d'une unité ou pile alliée (10.3). */
  menacent(h) { return this.memo('men' + h, () => this.u.filter(u => u.sd === 'G' && !u.disp && distance(u.hex, h) <= u.mv + 1 && (distance(u.hex, h) === 1 || vois(h).some(v => this.atteint(u).has(v))))) }

  // ---------- encerclement (10.3) ----------
  encercle(h, sd = 'A') { const e = autre(sd), z = this.zoc(e), l = vois(h); return l.length === 6 && l.every(v => z.has(v) || this.pile(e, v).length) }
  /** Les unités allemandes proches pourraient-elles achever l'encerclement de cet hex ? */
  danger(h) {
    return this.memo('dan' + h, () => {
      const l = vois(h); if (l.length < 6) return false
      const z = this.zoc('G'), reste = l.filter(v => !z.has(v) && !this.pile('G', v).length); if (!reste.length) return true
      // chaque unité mobile offre les hex du pourtour qu'elle couvrirait depuis chacune de ses destinations
      const offres = []
      for (const u of this.u) {
        if (u.sd !== 'G' || u.disp || distance(u.hex, h) > u.mv + 2) continue
        if (l.some(v => v === u.hex || vois(u.hex).includes(v)) && this.exerce(this.pile('G', u.hex), u.hex, 'G') && this.pile('G', u.hex).length === 1) continue // elle couvre déjà : elle reste
        const vus = new Set()
        for (const p of this.atteint(u).keys()) {
          if (distance(p, h) > 2 || p === h) continue
          const c = u.f > 0 || estVille(p) || HEX[p].ww || this.pile('G', p).length ? [p, ...vois(p)] : [p]
          const cl = reste.filter(v => c.includes(v)).join(); if (cl) vus.add(cl)
        }
        if (vus.size) offres.push([...vus].map(x => x.split(',')))
      }
      if (new Set(offres.flat(2)).size < reste.length) return false
      const couvre = (manque, pris) => {
        if (!manque.length) return true
        for (let i = 0; i < offres.length; i++) if (!pris.has(i)) for (const c of offres[i]) if (c.includes(manque[0])) {
          pris.add(i); if (couvre(manque.filter(v => !c.includes(v)), pris)) return true; pris.delete(i)
        }
        return false
      }
      return couvre(reste, new Set())
    })
  }

  // ---------- ligne de front alliée (12.2) ----------
  /**
   * Largeur de la brèche : nombre minimal d'hex à boucher pour couper tout chemin libre entre les bords est et ouest
   * (0 : la ligne est intacte). Le calcul s'arrête dès que `max` est dépassé.
   */
  breche(max = 99) {
    const ouestXXX = this.u.filter(u => u.co === 'XXX' && T.ouestMeuse(u.hex)), S = ouestXXX.length ? this.sans(...ouestXXX.map(u => u.id)) : this
    const puits = new Set(ouestXXX.map(u => u.hex)), z = S.zoc('A')
    const libre = h => puits.has(h) || (!S.pile('A', h).length && !z.has(h) && !(estVille(h) && this.ville(h) === 'A'))
    const fin = h => puits.has(h) || T.bordOuest(h), src = TOUS.filter(h => col1(h) && libre(h)), suiv = new Map(), prec = new Map(); let n = 0
    // flot maximal à sommets de capacité 1 : suiv/prec décrivent les chemins déjà trouvés
    for (; n <= max; n++) {
      const vu = new Map(), f = []
      for (const h of src) if (!prec.has(h) && !(suiv.has(h))) { vu.set(h + 'i', null); f.push(h + 'i') }
      let but = null
      while (f.length && !but) {
        const x = f.shift(), h = x.slice(0, 4), ent = x[4] === 'i', pousse = y => { if (!vu.has(y)) { vu.set(y, x); f.push(y) } }
        const pris = suiv.has(h)
        if (ent) { if (!pris) pousse(h + 'o'); else if (prec.get(h)) pousse(prec.get(h) + 'o') }
        else {
          if (fin(h) && !(pris && suiv.get(h) === 'fin')) { but = x; break }
          for (const v of vois(h)) if (libre(v) && suiv.get(h) !== v && !(suiv.has(v) && prec.get(v) === null)) pousse(v + 'i')
          if (pris) pousse(h + 'i')
        }
      }
      if (!but) return n
      const ch = []; for (let x = but; x; x = vu.get(x)) ch.unshift(x)
      // arcs du chemin augmentant : sortie → entrée (nouvel arc) ou entrée → sortie (arc rendu)
      const plus = [], moins = []
      for (let i = 1; i < ch.length; i++) { const a = ch[i - 1], b = ch[i]; if (a.slice(0, 4) === b.slice(0, 4)) continue; if (a[4] === 'o') plus.push([a.slice(0, 4), b.slice(0, 4)]); else moins.push([b.slice(0, 4), a.slice(0, 4)]) }
      for (const [a, b] of moins) { if (suiv.get(a) === b) suiv.delete(a); if (prec.get(b) === a) prec.delete(b) }
      for (const [a, b] of plus) { suiv.set(a, b); prec.set(b, a) }
      prec.set(ch[0].slice(0, 4), null); suiv.set(but.slice(0, 4), 'fin')
    }
    return n
  }
  largeurBreche() { return this.memo('br', () => this.breche()) }
  /** La situation obtenue ouvre-t-elle ou élargit-elle une brèche par rapport à celle-ci ? */
  ouvreBreche(apres) { const b = this.largeurBreche(); return apres.breche(b) > b }

  // ---------- unités hors contact (9.3) ----------
  horsContact(u) {
    if (u.disp || u.sup >= 3 || !this.enCom('A', u.hex)) return false
    const l = this.pile('A', u.hex)
    if (l.length > 1 && (pas(l) >= 5 || force(l) >= 8) && !this.encercle(u.hex) && l.every(q => q.sel >= u.sel)) return true
    return !this.menacent(u.hex).length && !this.ouvreBreche(this.sans(u.id))
  }
}
const col1 = h => T.col(h) === 1
const AUCUN = new Set()
