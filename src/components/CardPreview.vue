<script setup>
// Aperçu agrandi de la carte survolée (main, défausses ou cartes jouées sur la carte).
import { computed } from 'vue'
import { usePartie } from '../stores/partie.js'
import { glisse } from '../composables/glisser.js'

const p = usePartie(), t = p.t
const n = computed(() => glisse.apercu?.n)
const texte = computed(() => {
  const c = t.CARD[n.value]; if (!c) return ''
  const nf = t.fuelOut(n.value, p.PH.day)
  return `Carte ${n.value} · ${c.side === 'G' ? 'allemande' : 'alliée'}` + (t.SOLO && c.side === 'A' ? '' : ` · ${c.prim ? 'principale' : 'supplémentaire'}`)
    + (t.SOLO && c.cv != null ? ` · CV ${c.cv}` : '') + (nf.length ? ` · sans carburant aujourd’hui : ${nf.join(', ')}` : '')
})
const bas = computed(() => (document.getElementById('dock')?.offsetHeight ?? 160) + 24)
</script>

<template>
  <div id="preview" :style="n != null ? { display: 'block', bottom: bas + 'px' } : {}">
    <div :style="n != null ? { backgroundImage: `url(${t.IMGS[t.CARD[n].img]})` } : {}"></div>
    <p>{{ texte }}</p>
  </div>
</template>
