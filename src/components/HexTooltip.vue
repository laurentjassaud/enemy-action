<script setup>
// Bulle d'aide : toutes les unités et marqueurs de l'hex survolé.
import { computed, ref, watch, nextTick } from 'vue'
import { usePartie } from '../stores/partie.js'

const props = defineProps({ hex: String, x: Number, y: Number })
const p = usePartie(), t = p.t
const el = ref(null), pos = ref({ left: 0, top: 0 })

const ici = computed(() => props.hex ? p.S.filter(s => s.loc === 'map' && s.hex === props.hex).sort((a, b) => b.o - a.o) : [])
const nbUnites = computed(() => ici.value.filter(s => !t.byId[s.id].mk).length)
const ligne = s => {
  const b = t.byId[s.id], nm = t.pname(s), [camp, reste] = nm.includes(' – ') ? nm.split(' – ') : ['', nm]
  let sl = ''
  if (t.ASOLO) { if (b.us && b.fm.sd === 'G') { const u = b.us[Math.min(t.lvOf(s), b.us.length - 1)]; sl = ` · sél. ${String(u[2]).padStart(2, '0')} · pot. ${u[0]}${u[1] ? ' [ ]' : ''}` } }
  else if (t.SOLO && b.sel) sl = ` · sél. ${String(b.sel[Math.min(t.lvOf(s), b.sel.length - 1)]).padStart(2, '0')}`
  return { s, mk: b.mk, reste, sous: camp + sl + (s.moved ? ' · déplacé' : '') }
}
// la bulle reste dans l'écran : à droite et sous le pointeur, sinon au-dessus
watch(() => [props.x, props.y, props.hex], async () => {
  await nextTick(); if (!el.value) return
  const r = el.value.getBoundingClientRect()
  pos.value = { left: Math.min(props.x + 16, innerWidth - r.width - 8), top: props.y + 16 + r.height > innerHeight - 8 ? props.y - r.height - 12 : props.y + 16 }
}, { immediate: true })
</script>

<template>
  <div v-if="ici.length" id="tip" ref="el" :style="{ display: 'block', left: pos.left + 'px', top: pos.top + 'px' }">
    <h4>Hex {{ hex }} · {{ nbUnites }} unité{{ nbUnites > 1 ? 's' : '' }}</h4>
    <div class="us">
      <div v-for="l in ici.map(ligne)" :key="l.s.id" class="u" :class="{ mk: l.mk, mv: l.s.moved }">
        <img :src="t.IMGS[t.imgOf(l.s)]" alt=""><span>{{ l.reste }}<em>{{ l.sous }}</em></span>
      </div>
    </div>
    <p style="margin:6px 0 0;color:#8f978f;font-size:11px">Clic droit sur une unité : −1 pas · Maj + clic droit : +1 pas</p>
  </div>
</template>
