<script setup>
// Bulle d'aide près du pointeur : une liste d'unités et de marqueurs (hex de la carte, jour du calendrier).
import { computed, ref, watch, nextTick } from 'vue'
import { usePartie } from '../stores/partie.js'

const props = defineProps({ titre: String, unites: { type: Array, required: true }, x: Number, y: Number, parCamp: Boolean })
const { t } = usePartie()
const el = ref(null), pos = ref({ left: 0, top: 0 })

/** Une seule liste, ou une par camp présent (`parCamp`). */
const groupes = computed(() => {
  if (!props.parCamp) return [{ cle: 'tout', unites: props.unites }]
  const allemand = s => t.byId[s.id].fm?.sd === 'G'
  return [{ cle: 'G', titre: 'Allemands', unites: props.unites.filter(allemand) }, { cle: 'A', titre: 'Alliés', unites: props.unites.filter(s => !allemand(s)) }].filter(g => g.unites.length)
})
const ligne = s => {
  const b = t.byId[s.id], nm = t.pname(s), [camp, reste] = nm.includes(' – ') ? nm.split(' – ') : ['', nm]
  let sl = ''
  if (t.ASOLO) { if (b.us && b.fm.sd === 'G') { const u = b.us[Math.min(t.lvOf(s), b.us.length - 1)]; sl = ` · sél. ${String(u[2]).padStart(2, '0')} · pot. ${u[0]}${u[1] ? ' [ ]' : ''}` } }
  else if (t.SOLO && b.sel) sl = ` · sél. ${String(b.sel[Math.min(t.lvOf(s), b.sel.length - 1)]).padStart(2, '0')}`
  return { s, mk: b.mk, reste, sous: camp + sl + (s.moved ? ' · déplacé' : '') }
}
// la bulle reste dans l'écran : à droite et sous le pointeur, sinon au-dessus
watch(() => [props.x, props.y, props.titre, props.unites.length], async () => {
  await nextTick(); if (!el.value) return
  const r = el.value.getBoundingClientRect(), dessous = props.y + 16
  pos.value = { left: Math.max(8, Math.min(props.x + 16, innerWidth - r.width - 8)), top: dessous + r.height > innerHeight - 8 ? Math.max(8, props.y - r.height - 12) : dessous }
}, { immediate: true })
</script>

<template>
  <div v-if="unites.length" ref="el" class="tip" :style="{ left: pos.left + 'px', top: pos.top + 'px' }">
    <h4>{{ titre }}</h4>
    <template v-for="g in groupes" :key="g.cle">
      <h5 v-if="g.titre" :class="g.cle">{{ g.titre }} · {{ g.unites.length }}</h5>
      <div class="us">
        <div v-for="l in g.unites.map(ligne)" :key="l.s.id" class="u" :class="{ mk: l.mk, mv: l.s.moved }">
          <img :src="t.IMGS[t.imgOf(l.s)]" alt=""><span>{{ l.reste }}<em>{{ l.sous }}</em></span>
        </div>
      </div>
    </template>
    <p v-if="$slots.default" class="aide"><slot /></p>
  </div>
</template>
