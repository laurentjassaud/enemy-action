<script setup>
// Image d'une carte ; un clic l'affiche en grand.
import { useIA } from '../../composables/ia.js'
defineProps({ img: { type: String, required: true } })
const { t, IMGS } = useIA()
</script>

<template>
  <div class="im" :style="{ backgroundImage: `url(${IMGS[img]})` }" @click="t.agrandir(img)"></div>
</template>
