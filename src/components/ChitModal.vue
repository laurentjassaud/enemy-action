<script setup>
// Jetons de combat : tirage dans la tasse, jeton bleu, mise de côté ; jetons et fenêtre glissables.
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue'
import gsap from 'gsap'
import { usePartie } from '../stores/partie.js'
import { useFenetreMobile } from '../composables/fenetre.js'

const p = usePartie(), t = p.t
const plateau = ref(null), fen = ref(null), tete = ref(null)
const { style: styleFen } = useFenetreMobile(fen, tete)
const tire = ref(null)
const confirmer = ref(false); let minuterie = 0

const hauteur = computed(() => {
  const w = plateau.value?.clientWidth || 600, cols = Math.max(1, Math.floor((w - 10) / 170)), rows = Math.ceil(p.C.cur.length / cols)
  return Math.max(300, rows * 92 + 20, ...p.C.cur.map(c => c.y + 100))
})
async function piocher() {
  const n = t.piocherJeton(plateau.value?.clientWidth); if (n == null) return
  await nextTick()
  const el = plateau.value?.querySelector('.ch:last-of-type')
  if (el) gsap.from(el, { scale: 0.4, rotation: -20, opacity: 0, duration: 0.35, ease: 'back.out(1.8)', clearProps: 'all' })
}
function remplir() {
  if (!confirmer.value) { confirmer.value = true; minuterie = setTimeout(() => { confirmer.value = false }, 3000); return }
  clearTimeout(minuterie); confirmer.value = false; t.remplirTasse()
}
// glisser un jeton dans le plateau
let g = null
function bas(e, c) {
  e.preventDefault(); plateau.value.setPointerCapture(e.pointerId)
  c.z = Math.max(...p.C.cur.map(q => q.z || 1)) + 1; g = { c, el: e.currentTarget, ox: e.clientX - c.x, oy: e.clientY - c.y }; g.el.classList.add('drag')
}
function bouge(e) {
  if (!g) return; const W = plateau.value.clientWidth - g.el.offsetWidth, H = plateau.value.clientHeight - g.el.offsetHeight
  g.c.x = Math.max(0, Math.min(W, e.clientX - g.ox)); g.c.y = Math.max(0, Math.min(H, e.clientY - g.oy))
}
function haut() { if (g) { g.el.classList.remove('drag'); g = null } }
const echap = e => { if (e.key === 'Escape') p.ui.tasseOuverte = false }
onMounted(() => addEventListener('keydown', echap)); onBeforeUnmount(() => removeEventListener('keydown', echap))
</script>

<template>
  <div id="modal" ref="fen" role="dialog" aria-labelledby="mtitle" :class="{ open: p.ui.tasseOuverte }" :style="styleFen">
    <div id="mhead" ref="tete"><h2 id="mtitle">Jetons de combat</h2><button id="mclose" aria-label="Fermer" @click="p.ui.tasseOuverte = false">×</button></div>
    <div id="mbody">
      <div id="mctl"><button id="draw" ref="tire" :disabled="!p.C.cup.length" @click="piocher">Piocher un pion de combat</button>
        <span id="cup">{{ p.C.cup.length }} jeton(s) dans la tasse · {{ p.C.aside.length }} de côté</span></div>
      <div id="tray" ref="plateau" :style="{ height: hauteur + 'px' }" @pointermove="bouge" @pointerup="haut" @pointercancel="haut">
        <div class="empty" :style="{ display: p.C.cur.length ? 'none' : 'grid' }">Les jetons tirés apparaissent ici, recto et verso.<br>Glissez-les pour séparer ceux qui s’appliquent de ceux qui ne s’appliquent pas.</div>
        <div v-for="(c, i) in p.C.cur" :key="c.n" class="ch" :class="{ blue: t.CH[c.n].blue }" :style="{ left: c.x + 'px', top: c.y + 'px', zIndex: c.z || 1 }" @pointerdown="bas($event, c)">
          <span class="n">{{ i + 1 }}</span><img :src="t.IMGS[t.CH[c.n].f]" :alt="`Jeton ${c.n} recto`"><img :src="t.IMGS[t.CH[c.n].b]" :alt="`Jeton ${c.n} verso`">
        </div>
      </div>
      <p id="mnote"><template v-if="p.ui.tasseBleu"><b>Jeton bleu tiré :</b>{{ ' ' }}</template>{{ p.ui.tasseNote }}</p>
      <div id="mctl2" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">
        <button id="endc" class="mbtn" @click="t.finCombat()">Fin du combat (mettre de côté)</button>
        <button id="refill" class="mbtn" @click="remplir">{{ confirmer ? 'Confirmer ?' : 'Tout remettre dans la tasse' }}</button>
      </div>
    </div>
  </div>
</template>
