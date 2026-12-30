<script setup>
// Commandes d'une carte de l'IA : passées (barrées), en cours, exécutée.
defineProps({ commandes: { type: Array, required: true } })
</script>

<template>
  <ol class="cmd">
    <li v-for="(c, i) in commandes" :key="i" :class="c.etat">{{ c.txt }}<template v-if="c.pourquoi">&nbsp;<em>— {{ c.pourquoi }}</em></template></li>
  </ol>
</template>
