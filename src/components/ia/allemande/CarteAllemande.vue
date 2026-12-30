<script setup>
// Carte allemande : avec ses commandes et ses tactiques, ou en vignette (`mini`).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import CarteIA from '../CarteIA.vue'
import ListeCommandes from '../ListeCommandes.vue'

const props = defineProps({ n: { type: Number, required: true }, sous: { type: String, default: '' }, mini: Boolean })
const { CARD, gs } = useIA()
const c = computed(() => CARD[props.n])
const sousTitre = computed(() => props.mini ? props.sous : `${props.sous} · CV ${c.value.cv}${c.value.prim ? ' · principale' : ''}`)
</script>

<template>
  <CarteIA :img="c.img" :titre="`Carte ${n} · ${gs.lbl(n)}`" :sous="sousTitre" :mini="mini">
    <template v-if="!mini">
      <ListeCommandes :commandes="gs.commandes(n)" />
      <div class="tacs"><span v-for="(x, i) in c.as.tac" :key="i" class="tac">{{ x.nm }}{{ gs.dr(x.d) }}</span><template v-if="c.as.ret">&nbsp;<span class="sub">retour dans la pioche</span></template></div>
    </template>
  </CarteIA>
</template>
