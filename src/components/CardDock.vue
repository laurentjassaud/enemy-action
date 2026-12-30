<script setup>
// Main de cartes : pioche, défausses, onglets des camps, tirage, glisser vers la défausse, double-clic pour jouer.
import { computed, ref, nextTick } from 'vue'
import gsap from 'gsap'
import { usePartie } from '../stores/partie.js'
import { glisse } from '../composables/glisser.js'

const props = defineProps({ centreVue: Function })
const p = usePartie(), t = p.t
const mainEl = ref(null), piocheEl = ref(null), disP = ref(null), disS = ref(null)
const glisseCarte = ref(null)      // { n, x, y, go, cible }
let dernierClic = null

const P = computed(() => p.K[p.K.side] || { deck: [], hand: [], disP: [], disS: [], avail: [], future: [], okw: [] })
const faceDe = n => ({ backgroundImage: `url(${t.IMGS[t.CARD[n].img]})` })
const dos = computed(() => ({ backgroundImage: `url(${t.IMGS[t.DATA.backs[p.K.side]]})` }))
const sansCarburant = n => !p.K.hide && p.PH.day >= 20 && t.fuelOut(n, p.PH.day).length
const meta = computed(() => `main ${P.value.hand.length}/${p.limiteMain} · ${P.value.avail?.length ?? 0} suppl. disponible(s) · ${(P.value.future?.length ?? 0) + (p.K.side === 'G' ? (P.value.okw?.length ?? 0) : 0)} à venir`)
const camps = [['G', 'Allemand', '#8a949b'], ['A', 'Allié', '#6f8f4e']]

async function completer() {
  const got = t.completerMain(); await nextTick()
  // les cartes tirées partent de la pioche et glissent dans la main
  const src = piocheEl.value?.getBoundingClientRect(); if (!src || !mainEl.value) return
  got.forEach((n, i) => {
    const el = mainEl.value.querySelector(`.card[data-n="${n}"]`); if (!el) return
    const r = el.getBoundingClientRect()
    gsap.from(el, { x: src.left - r.left, y: src.top - r.top, rotation: -8, opacity: 0, duration: 0.45, delay: i * 0.07, ease: 'power3.out', clearProps: 'transform,opacity' })
  })
}
const basculerMain = () => { p.K.hide = !p.K.hide; if (p.K.hide) t.highlight(null) }
const apercu = n => { if (!p.K.hide) glisse.apercu = { n, main: true } }
const apercuPile = cle => { const a = P.value[cle]; if (a?.length) glisse.apercu = { n: a.at(-1), main: true } }
const finApercu = () => { if (glisse.apercu?.main) glisse.apercu = null }

const dans = (el, x, y) => { if (!el) return false; const r = el.getBoundingClientRect(); return x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8 }
function carteBas(e, n) { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); glisseCarte.value = { n, sx: e.clientX, sy: e.clientY, x: 0, y: 0, go: false, cible: null }; glisse.apercu = null }
function carteBouge(e) {
  const g = glisseCarte.value; if (!g) return
  if (!g.go && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 5) return
  g.go = true; g.x = e.clientX; g.y = e.clientY
  const sur = dans(disP.value, e.clientX, e.clientY) || dans(disS.value, e.clientX, e.clientY)
  g.cible = sur ? (t.CARD[g.n].prim ? 'P' : 'S') : null
}
function carteHaut(e) {
  const g = glisseCarte.value; glisseCarte.value = null; if (!g) return
  if (!g.go) {
    const now = Date.now()
    if (dernierClic && dernierClic.n === g.n && now - dernierClic.t < 380) { dernierClic = null; glisse.apercu = null; const [x, y] = props.centreVue(); t.jouerCarte(g.n, x, y); return }
    dernierClic = { n: g.n, t: now }; apercu(g.n); if (!p.K.hide) t.highlight(p.ui.selCard === g.n ? null : g.n); return
  }
  if (dans(disP.value, e.clientX, e.clientY) || dans(disS.value, e.clientX, e.clientY)) t.defausserDeMain(g.n)
}
</script>

<template>
  <div id="dock" :class="{ min: p.K.min }" @pointerleave="finApercu">
    <div class="piles"><div class="pile" id="pdeck" ref="piocheEl"><p class="zone-label">Pioche</p>
      <div class="slot"><template v-if="P.deck.length"><div class="stack"></div><div class="card" :style="dos"></div></template></div>
      <span class="count" id="cdeck">{{ P.deck.length }} carte(s)</span></div></div>
    <div class="handz">
      <div class="tabs">
        <button v-for="[s, nom, c] in camps" :key="s" class="tab" :class="{ on: p.K.side === s }" :data-s="s" :disabled="!p.mainActive" @click="t.changerCamp(s)">
          <span class="dot" :style="{ background: c }"></span>{{ nom }}{{ !t.SOLO && p.t.PR.side === s && !p.ui.couverture ? ' · vous' : '' }}</button>
        <button class="btn primary" id="fill" :disabled="!p.mainActive || !P.deck.length || P.hand.length >= p.limiteMain" @click="completer">Compléter sa main</button>
        <button class="btn" id="hide" :disabled="!p.mainActive" @click="basculerMain">{{ p.K.hide ? 'Montrer la main' : 'Masquer la main' }}</button>
        <button class="btn" id="dmin" :disabled="!p.mainActive" @click="p.K.min = !p.K.min">{{ p.K.min ? 'Agrandir' : 'Réduire' }}</button>
        <span class="meta" id="hmeta">{{ meta }}</span>
      </div>
      <div class="hand-row" id="hand" ref="mainEl" @pointermove="carteBouge" @pointerup="carteHaut" @pointercancel="carteHaut">
        <div v-for="n in P.hand" :key="n" class="card" :class="{ nofuel: sansCarburant(n), sel: p.ui.selCard === n, ghost: glisseCarte?.n === n && glisseCarte.go }" :data-n="n"
             :style="p.K.hide ? dos : faceDe(n)" :title="`Carte ${n}`" @pointerdown="carteBas($event, n)" @pointerenter="!glisseCarte && apercu(n)" @pointerleave="finApercu">
          <b v-if="sansCarburant(n)">Sans carburant</b>
        </div>
        <span v-if="!P.hand.length" class="hand-empty">{{ p.mainActive ? `Main vide · « Compléter sa main » tire jusqu’à ${p.limiteMain} cartes.` : 'Main vide · elle se tire automatiquement au début de la préparation des cartes.' }}</span>
      </div>
      <div id="dlog">{{ p.ui.dlog }}</div>
    </div>
    <div class="piles">
      <div class="pile" id="pdisP" ref="disP" :class="{ drop: glisseCarte?.cible === 'P' }"><p class="zone-label">Défausse princ.</p>
        <div class="slot" @pointerenter="apercuPile('disP')" @pointerleave="finApercu"><template v-if="P.disP.length"><div class="stack"></div><div class="card" :style="faceDe(P.disP.at(-1))"></div></template></div>
        <span class="count" id="cdisP">{{ P.disP.length }} carte(s)</span></div>
      <div class="pile" id="pdisS" ref="disS" :class="{ drop: glisseCarte?.cible === 'S' }"><p class="zone-label">Défausse suppl.</p>
        <div class="slot" @pointerenter="apercuPile('disS')" @pointerleave="finApercu"><template v-if="P.disS?.length"><div class="stack"></div><div class="card" :style="faceDe(P.disS.at(-1))"></div></template></div>
        <span class="count" id="cdisS">{{ P.disS?.length ?? 0 }} carte(s)</span></div>
    </div>
  </div>
  <div id="drag" :style="glisseCarte?.go ? { ...(p.K.hide ? dos : faceDe(glisseCarte.n)), display: 'block', left: glisseCarte.x - 46 + 'px', top: glisseCarte.y - 62 + 'px' } : {}"></div>
</template>
