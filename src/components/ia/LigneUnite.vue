<script setup>
// Une unité dans le panneau : pion (à glisser sur la carte s'il n'y est pas), nom (clic : centrer la vue), boutons.
import { computed } from 'vue'
import { useIA } from '../../composables/ia.js'
import { debutDeploiement } from '../../composables/glisser.js'

const props = defineProps({ s: { type: Object, required: true }, note: { type: String, default: '' }, etat: { type: String, default: '' } })
const { t, IMGS, gs } = useIA()
const l = computed(() => gs.ligne(props.s))
const image = computed(() => IMGS[t.imgOf(props.s)])
const horsCarte = computed(() => props.s.loc !== 'map')
function bas(e) { if (horsCarte.value) debutDeploiement(e, props.s.id, image.value) }
</script>

<template>
  <div class="ur" :class="etat">
    <img :src="image" alt="" :title="horsCarte ? 'Glisser sur la carte' : null" draggable="false" @pointerdown="bas">
    <div class="nm" @click="gs.centrer(s.id)"><span v-if="l.num" class="sel">{{ l.num }}</span>{{ l.nom }}<small>{{ l.detail }}{{ note ? ' · ' + note : '' }}</small></div>
    <div class="bt"><slot /></div>
  </div>
</template>
