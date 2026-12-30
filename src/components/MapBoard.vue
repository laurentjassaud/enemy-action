<script setup>
// Carte du jeu : déplacement de la vue, zoom, pions glissables, cartes jouées, bulle d'aide par hex.
import { computed, reactive, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import gsap from 'gsap'
import { usePartie } from '../stores/partie.js'
import { useCamera } from '../stores/camera.js'
import { glisse, annulerChoix } from '../composables/glisser.js'
import HexTooltip from './HexTooltip.vue'
import MenuPion from './MenuPion.vue'

const p = usePartie(), cam = useCamera(), t = p.t
const vue = ref(null)
const tip = reactive({ hex: null, x: 0, y: 0 })
const survol = ref('—')
const act = ref(null)          // geste en cours : pan, pinch, pion, carte jouée
const ptrs = new Map()

const tailleDe = s => { const b = t.byId[s.id]; return b.mk === 2 ? 44 : b.mk ? 60 : 80 }
/** Décalage d'un pion depuis le centre de l'hex ; un pont détruit est poussé vers son pont pour que sa flèche dépasse de la pile. */
const decalage = s => {
  if (!t.estPontDetruit(s.id)) return [s.dx, s.dy]
  const d = t.rotationDe(s), r = d * Math.PI / 180, e = d % 90 ? 38 : d ? 26 : 0   // en diagonale, le coin de l'unité cache davantage
  return [Math.sin(r) * e, -Math.cos(r) * e]
}
/** Position de chaque pion : les pions d'un même hex s'empilent avec un léger décalage, les ponts détruits toujours dessous. */
const positions = computed(() => {
  const groupes = {}, out = {}
  for (const s of [...p.S].sort((a, b) => a.o - b.o)) if (s.loc === 'map') (groupes[s.hex] = groupes[s.hex] || []).push(s)
  for (const [h, arr] of Object.entries(groupes)) {
    const [cx, cy] = t.center(h)
    let i = 0
    for (const s of arr) {
      const sz = tailleDe(s), [dx, dy] = decalage(s), bas = t.estPontDetruit(s.id), n = bas ? 0 : i++
      out[s.id] = { left: cx + dx - sz / 2 + n * 7, top: cy + dy - sz / 2 - n * 7, z: bas ? 5 : 10 + n }
    }
  }
  return out
})
const pions = computed(() => p.S.filter(s => s.loc === 'map'))
/** Pastilles d'état (dispersion, ravitaillement, carburant) au coin des unités, en solo. */
const pastilles = computed(() => {
  if (!t.GS.etatDe) return []
  const out = []
  for (const s of pions.value) {
    const e = t.GS.etatDe(s); if (!e) continue
    const n = e.sd === 'A' ? 'Allied' : 'German', l = [e.disp && ['disp', `Dispursed_${n}.png`, 'Dispersée'], e.oof && ['oof', 'Out_Of_Fuel.png', 'Sans carburant'],
      e.sup && ['sup', `${['', 'Low_Supply', 'Out_Of_Supply', 'Isolated'][e.sup]}_${n}.png`, ['', 'Ravitaillement faible', 'Non ravitaillée', 'Isolée'][e.sup]]].filter(Boolean)
    l.forEach(([k, img, lbl], i) => out.push({ id: s.id, k, img, lbl, i, s }))
  }
  return out
})
const stylePastille = b => { const q = positions.value[b.s.id]; return { left: q.left - 12 + b.i * 32 + 'px', top: q.top + 56 + 'px', zIndex: q.z } }
/** Derniers déplacements de l'IA, tracés sur la carte. */
const traces = computed(() => (t.SOLO && p.PH.trace || []).filter(x => x.l.length > 1).map(x => x.l.map(h => t.center(h).join()).join(' ')))
const styleDe = s => { const r = t.rotationDe(s); return r ? { ...placeDe(s), transform: `rotate(${r}deg)` } : placeDe(s) }
const placeDe = s => {
  const a = act.value
  if (a && a.type === 'piece' && a.go && a.s === s) return { left: a.x + 'px', top: a.y + 'px', zIndex: 999 }
  const q = positions.value[s.id]; return q ? { left: q.left + 'px', top: q.top + 'px', zIndex: q.z } : {}
}
const classeDe = s => { const b = t.byId[s.id]; return ['pc', b.mk && 'marker', b.mk === 2 && 'own', s.moved && 'moved', p.actifs.has(s.id) && 'act', act.value?.s === s && act.value.go && 'drag'] }
const hl = computed(() => { if (!glisse.hl) return null; const [x, y] = t.center(glisse.hl); return { left: x - 60 + 'px', top: y - 60 + 'px', display: 'block' } })
const nbDeplaces = computed(() => p.S.filter(s => s.moved).length)

const hexSous = (cx, cy) => { const [wx, wy] = cam.toWorld(cx, cy); return wx >= 0 && wy >= 0 && wx <= t.MW && wy <= t.MH ? t.hexAt(wx, wy) : null }
const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) }

function bas(e) {
  if (e.button !== 0 && e.pointerType === 'mouse') return
  ptrs.set(e.pointerId, [e.clientX, e.clientY])
  if (ptrs.size === 2) { act.value = { type: 'pinch', d: dist(), s0: cam.T.s }; return }
  // un pion est choisi : le clic désigne un hex, le glisser déplace la vue
  if (glisse.depl) { vue.value.setPointerCapture(e.pointerId); act.value = { type: 'pan', choix: true, x: e.clientX, y: e.clientY, tx: cam.T.x, ty: cam.T.y }; return }
  const pcd = e.target.closest('.pcard')
  if (pcd) {
    const n = +pcd.dataset.n
    if (e.target.closest('.x')) { t.defausserJouee(n); ptrs.delete(e.pointerId); return }
    vue.value.setPointerCapture(e.pointerId)
    const q = p.K.played.find(c => c.n === n), [wx, wy] = cam.toWorld(e.clientX, e.clientY)
    q.z = ++p.ui.topZ
    act.value = { type: 'card', q, ox: wx - q.x, oy: wy - q.y, sx: e.clientX, sy: e.clientY, go: false }; tip.hex = null; return
  }
  const el = e.target.closest('.pc'), s = el && p.S.find(q => q.id === el.dataset.id)
  vue.value.setPointerCapture(e.pointerId)
  if (s && !s.moved) {
    const [wx, wy] = cam.toWorld(e.clientX, e.clientY), q = positions.value[s.id]
    act.value = { type: 'piece', s, ox: wx - q.left, oy: wy - q.top, x: q.left, y: q.top, from: s.hex, sx: e.clientX, sy: e.clientY, go: false }; tip.hex = null
  } else act.value = { type: 'pan', x: e.clientX, y: e.clientY, tx: cam.T.x, ty: cam.T.y }
}
function bouge(e) {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY])
  const h = hexSous(e.clientX, e.clientY); survol.value = h || '—'
  const a = act.value
  if (!a) {
    const pcv = e.target.closest?.('.pcard')
    if (pcv) { tip.hex = null; glisse.apercu = { n: +pcv.dataset.n, main: false }; return }
    if (glisse.apercu && !glisse.apercu.main) glisse.apercu = null
    const el = e.target.closest?.('.pc')
    Object.assign(tip, { hex: el ? p.S.find(q => q.id === el.dataset.id).hex : h, x: e.clientX, y: e.clientY }); return
  }
  if (a.type === 'pinch' && ptrs.size === 2) { const [u, v] = [...ptrs.values()]; cam.zoomAt(a.s0 * dist() / a.d / cam.T.s, (u[0] + v[0]) / 2, (u[1] + v[1]) / 2); return }
  if (a.type === 'pan') { cam.T.x = a.tx + e.clientX - a.x; cam.T.y = a.ty + e.clientY - a.y; return }
  if (!a.go && Math.hypot(e.clientX - a.sx, e.clientY - a.sy) < 4) return
  a.go = true
  const [wx, wy] = cam.toWorld(e.clientX, e.clientY)
  if (a.type === 'card') { a.q.x = wx - a.ox; a.q.y = wy - a.oy; return }
  if (a.type === 'piece') { a.x = wx - a.ox; a.y = wy - a.oy; glisse.hl = h }
}
function haut(e) {
  ptrs.delete(e.pointerId); glisse.hl = null
  const a = act.value; act.value = null; if (!a) return
  if (a.choix) { if (e.type === 'pointerup' && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 4) placerChoix(e); return }
  if (a.type === 'card') { if (!a.go) t.highlight(p.ui.selCard === a.q.n ? null : a.q.n); return }
  if (a.type !== 'piece' || !a.go) return
  const dz = document.elementFromPoint(e.clientX, e.clientY), zone = dz && dz.closest('[data-zone]')
  if (zone) { t.versZone(a.s.id, zone.dataset.zone, zone.dataset.lbl || zone.dataset.zone); return }
  const sz = tailleDe(a.s), vers = t.estPontDetruit(a.s.id) ? hexSous(e.clientX, e.clientY) : t.hexAt(a.x + sz / 2 - a.s.dx, a.y + sz / 2 - a.s.dy)
  if (vers && vers !== a.from) t.deplacer(a.s.id, vers)
  if (vers) t.viserPont(a.s.id, ...cam.toWorld(e.clientX, e.clientY))
}
function molette(e) { cam.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY) }
/** Dépose dans l'hex cliqué le pion choisi hors de la carte. */
function placerChoix(e) {
  const h = hexSous(e.clientX, e.clientY); if (!h || !glisse.depl) return
  const { id } = glisse.depl; annulerChoix(); t.deployer(id, h); t.viserPont(id, ...cam.toWorld(e.clientX, e.clientY))
}
const nomChoisi = computed(() => { const s = glisse.depl && p.S.find(q => q.id === glisse.depl.id); return s ? t.pname(s) : '' })
watch(() => glisse.depl && p.S.find(q => q.id === glisse.depl.id)?.loc !== glisse.depl.loc, parti => { if (parti) annulerChoix() })

// clic droit : perte d'un pas ; pont détruit, flèche vers le pont suivant ; pour une unité qui vient de sortir de la réserve, un menu
const menuPion = ref(null)
/** Unité visée : le pion lui-même ou, sous un marqueur, l'unité du dessus de la pile. */
const uniteVisee = id => {
  if (!t.byId[id].mk) return id
  const h = p.S.find(q => q.id === id).hex
  return p.S.filter(q => q.loc === 'map' && q.hex === h && !t.byId[q.id].mk).sort((a, b) => b.o - a.o)[0]?.id
}
function menu(e) {
  if (glisse.depl) { e.preventDefault(); annulerChoix(); return }
  const et = e.target.closest('.etat'); if (et) { e.preventDefault(); t.GS.actions.etatPion(et.dataset.u, et.dataset.k, et.dataset.k === 'sup' ? 0 : false); return }
  const el = e.target.closest('.pc'); if (!el) return
  e.preventDefault(); tip.hex = null
  if (t.estPontDetruit(el.dataset.id)) { t.pontSuivant(el.dataset.id); return }
  const regagner = e.shiftKey || e.altKey, id = uniteVisee(el.dataset.id)
  if (!regagner && id && t.peutReplacer(id)) menuPion.value = { id, x: e.clientX, y: e.clientY }
  else t.changerPas(el.dataset.id, regagner)
}
function sortie() { tip.hex = null }

// le pion choisi suit le pointeur, l'hex visé est surligné
function deplBouge(e) {
  if (!glisse.depl) return
  Object.assign(glisse.depl, { x: e.clientX, y: e.clientY })
  const el = document.elementFromPoint(e.clientX, e.clientY)
  glisse.hl = el && el.closest('#view') ? hexSous(e.clientX, e.clientY) : null
}

// centrer la vue sur un pion (panneau de l'IA) et le faire briller
t.centrerSur = id => {
  const s = p.S.find(q => q.id === id); if (!s) return
  const [x, y] = t.center(s.hex); cam.centrer(x, y)
  requestAnimationFrame(() => { const el = vue.value?.querySelector(`.pc[data-id="${CSS.escape(id)}"]`); if (el) gsap.fromTo(el, { filter: 'drop-shadow(0 0 0px #f3d9a2)' }, { filter: 'drop-shadow(0 0 14px #f3d9a2)', duration: 0.45, repeat: 3, yoyo: true, clearProps: 'filter' }) })
}
/** Point de la carte au centre de l'écran (pour poser une carte jouée). */
defineExpose({ centreVue: () => cam.toWorld(innerWidth / 2, innerHeight / 2 - 60) })

const redim = () => { if (cam.T.s < cam.fitS()) cam.fit() }
onMounted(() => { addEventListener('pointermove', deplBouge); addEventListener('resize', redim) })
onBeforeUnmount(() => { removeEventListener('pointermove', deplBouge); removeEventListener('resize', redim) })
</script>

<template>
  <div id="view" ref="vue" :class="{ pan: act?.type === 'pan' }" @pointerdown="bas" @pointermove="bouge" @pointerup="haut" @pointercancel="haut"
       @wheel.prevent="molette" @contextmenu="menu" @pointerleave="sortie">
    <div id="world" :style="{ transform: cam.transform, '--hl': (2 / cam.T.s) + 'px', '--inv': 1 / cam.T.s }">
      <img class="map" id="mapimg" :src="p.images.carte" :alt="t.ASOLO ? 'Carte du jeu solo allié' : t.SOLO ? 'Carte du jeu solo allemand' : 'Carte du jeu à deux joueurs'" draggable="false">
      <svg id="hl" viewBox="-60 -60 120 120" width="120" height="120" :style="hl || {}"><polygon points="0,-58 50.2,-29 50.2,29 0,58 -50.2,29 -50.2,-29" fill="rgba(243,217,162,.25)" stroke="#f3d9a2" stroke-width="4" /></svg>
      <img v-for="s in pions" :key="s.id" :class="classeDe(s)" :style="styleDe(s)" :src="t.IMGS[t.imgOf(s)]" :alt="t.byId[s.id].name" :data-id="s.id" draggable="false">
      <img v-for="b in pastilles" :key="b.id + b.k" class="etat" :style="stylePastille(b)" :src="t.IMGS[b.img]" :alt="b.lbl" :title="b.lbl + ' · clic droit : retirer'" :data-u="b.id" :data-k="b.k" draggable="false">
      <svg v-if="traces.length" id="traces" :viewBox="`0 0 ${t.MW} ${t.MH}`" :width="t.MW" :height="t.MH" aria-hidden="true">
        <defs><marker id="pointe" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" /></marker></defs>
        <polyline v-for="(l, i) in traces" :key="i" :points="l" marker-end="url(#pointe)" />
      </svg>
      <div v-for="q in p.K.played || []" :key="'c' + q.n" class="pcard" :class="{ sel: p.ui.selCard === q.n, drag: act?.q === q && act.go }" :data-n="q.n"
           :style="{ backgroundImage: `url(${t.IMGS[t.CARD[q.n].img]})`, left: q.x + 'px', top: q.y + 'px', zIndex: 600 + (q.z || 0) }"
           :title="`Carte ${q.n} jouée · clic : unités activées · glisser : déplacer`">
        <button class="x" aria-label="Défausser la carte" title="Défausser">×</button>
      </div>
    </div>
  </div>
  <div id="info">Hex <b id="hx">{{ survol }}</b> · <span id="mv">{{ nbDeplaces }}</span> pion(s) déplacé(s) · zoom <span id="zm">{{ Math.round(cam.T.s * 100) }}</span> %</div>
  <HexTooltip v-if="!act && !glisse.depl" :hex="tip.hex" :x="tip.x" :y="tip.y" />
  <MenuPion v-if="menuPion" v-bind="menuPion" :key="menuPion.id" @fermer="menuPion = null" />
  <div v-if="glisse.depl" id="choix" role="status">Cliquez l’hex où placer <b>{{ nomChoisi }}</b> <button @click="annulerChoix()">Annuler (Échap)</button></div>
  <img id="rdrag" alt="" :src="glisse.depl?.src" :style="glisse.depl ? { display: 'block', left: glisse.depl.x - 40 + 'px', top: glisse.depl.y - 40 + 'px' } : {}">
</template>
