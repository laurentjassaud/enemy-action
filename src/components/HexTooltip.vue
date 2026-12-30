<script setup>
// Bulle d'aide : toutes les unités et marqueurs de l'hex survolé.
import { computed } from 'vue'
import { usePartie } from '../stores/partie.js'
import BulleUnites from './BulleUnites.vue'

const props = defineProps({ hex: String, x: Number, y: Number })
const p = usePartie(), t = p.t
const ici = computed(() => props.hex ? p.S.filter(s => s.loc === 'map' && s.hex === props.hex).sort((a, b) => b.o - a.o) : [])
const nbUnites = computed(() => ici.value.filter(s => !t.byId[s.id].mk).length)
</script>

<template>
  <BulleUnites :titre="`Hex ${hex} · ${nbUnites} unité${nbUnites > 1 ? 's' : ''}`" :unites="ici" :x="x" :y="y">Clic droit sur une unité : −1 pas · Maj + clic droit : +1 pas</BulleUnites>
</template>
