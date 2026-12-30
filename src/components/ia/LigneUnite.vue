<script setup>
// Une unité dans le panneau : pion (hors carte, un clic le choisit pour le placer), nom (clic : centrer la vue), boutons.
import { computed } from 'vue'
import { useIA } from '../../composables/ia.js'
import { choisirPion, glisse } from '../../composables/glisser.js'

const props = defineProps({ s: { type: Object, required: true }, note: { type: String, default: '' }, etat: { type: String, default: '' } })
const { t, IMGS, gs } = useIA()
const l = computed(() => gs.ligne(props.s))
const image = computed(() => IMGS[t.imgOf(props.s)])
const horsCarte = computed(() => props.s.loc !== 'map')
function choisir(e) { if (horsCarte.value) choisirPion(e, props.s, image.value) }
</script>

<template>
  <div class="ur" :class="etat">
    <img :src="image" alt="" :class="{ choisir: horsCarte, choisi: glisse.depl?.id === s.id }" :title="horsCarte ? 'Cliquez, puis cliquez un hex de la carte' : null" draggable="false" @click="choisir">
    <div class="nm" @click="gs.centrer(s.id)"><span v-if="l.num" class="sel">{{ l.num }}</span>{{ l.nom }}<small>{{ l.detail }}{{ note ? ' · ' + note : '' }}</small></div>
    <div class="bt"><slot /></div>
  </div>
</template>
