<script setup>
// Carte de commandement alliée : avec la liste de ses commandes, ou en vignette pendant une activation.
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import CarteIA from '../CarteIA.vue'
import ListeCommandes from '../ListeCommandes.vue'

const props = defineProps({ n: { type: Number, required: true }, sous: { type: String, default: '' }, mini: Boolean })
const { PH, CARD, gs } = useIA()
const c = computed(() => CARD[props.n])
const sousTitre = computed(() => props.sous || (props.mini ? gs.cmdTxt(c.value.sc[PH.ai.i]) : ''))
</script>

<template>
  <CarteIA :img="c.img" :titre="`Carte ${n} · ${c.sf.lbl}`" :sous="sousTitre" :mini="mini">
    <ListeCommandes v-if="!mini" :commandes="gs.commandes(n)" />
  </CarteIA>
</template>
