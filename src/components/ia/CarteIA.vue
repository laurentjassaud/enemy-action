<script setup>
// Carte de l'IA : image, titre, sous-titre et contenu libre. `mini` : vignette sur une ligne.
import ImageCarte from './ImageCarte.vue'
defineProps({ img: { type: String, required: true }, titre: { type: String, required: true }, sous: { type: String, default: null }, mini: Boolean })
</script>

<template>
  <div class="acard" :class="{ mini }">
    <ImageCarte :img="img" />
    <div><h4>{{ titre }}</h4><div v-if="sous !== null" class="sub">{{ sous }}</div><slot /></div>
  </div>
</template>
