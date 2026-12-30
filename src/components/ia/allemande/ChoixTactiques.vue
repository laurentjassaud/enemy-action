<script setup>
// Cartes de tactique du joueur allié : une case par carte, une liste pour les cartes d'armée (12.33) et le bonus (12.34).
import { reactive, watch } from 'vue'

const props = defineProps({ cartes: { type: Array, required: true } })
const choix = defineModel({ type: Array, required: true })
const pris = reactive({})   // n° de carte (« bonus » sans carte) → rang de la tactique, ou ''
const cle = x => x.n ?? 'bonus'
const publier = () => { choix.value = props.cartes.filter(x => pris[cle(x)] !== undefined && pris[cle(x)] !== '').map(x => ({ carte: x.n, nms: x.l[pris[cle(x)]].nms })) }
watch(() => props.cartes.map(cle).join(), () => { for (const k of Object.keys(pris)) if (!props.cartes.some(x => String(cle(x)) === k)) delete pris[k]; publier() })
</script>

<template>
  <p v-if="!cartes.length" class="sub grand">Aucune carte de votre main ne porte de tactique aujourd’hui.</p>
  <div v-else class="chk">
    <template v-for="x in cartes" :key="cle(x)">
      <label v-if="x.l.length === 1"><input type="checkbox" :checked="pris[cle(x)] === 0" @change="pris[cle(x)] = $event.target.checked ? 0 : ''; publier()">Carte {{ x.n }} · {{ x.l[0].lbl }}</label>
      <label v-else class="joker">{{ x.n == null ? 'Bonus de l’activation d’armée' : `Carte ${x.n} (au choix)` }}
        <select :value="pris[cle(x)] ?? ''" @change="pris[cle(x)] = $event.target.value === '' ? '' : +$event.target.value; publier()"><option value="">Ne pas jouer</option><option v-for="(y, i) in x.l" :key="i" :value="i">{{ y.lbl }}</option></select></label>
    </template>
  </div>
</template>
