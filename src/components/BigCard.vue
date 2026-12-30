<script setup>
// Carte affichée en grand (clic sur une carte du panneau de l'IA).
import { usePartie } from '../stores/partie.js'
const p = usePartie(), t = p.t
</script>

<template>
  <div id="bigc" :class="{ open: !!p.ui.agrandie }" @click="p.ui.agrandie = null">
    <div :style="p.ui.agrandie ? { backgroundImage: `url(${t.IMGS[p.ui.agrandie]})` } : {}"></div>
  </div>
</template>
