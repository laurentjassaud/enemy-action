<script setup>
// Étape 4 : réserves actives placées sur les détachements (15.4).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'
const { PH, gs, act } = useIA()
const v = computed(() => gs.releve())
</script>

<template>
  <p v-if="gs.sansDetachements || PH.day < 18">Pas de remplacement des détachements avant le 18 (ni dans ce scénario).</p>
  <template v-else>
    <p>Réserves actives non entre crochets {{ PH.day >= 21 ? 'de tous types' : 'd’infanterie' }}, ordre décroissant, sur un détachement de leur armée, ravitaillé, non adjacent à une unité non entre crochets et à portée d’une unité alliée. Priorité : plus forte valeur de tenue, puis le plus près d’une unité active (15.4).</p>
    <p v-if="!v.R.length">Aucune réserve éligible.</p>
    <template v-else>
      <div class="ul"><LigneUnite v-for="s in v.R" :key="s.id" :s="s" /></div>
      <template v-if="v.detachements.length">
        <p>Détachements candidats :</p>
        <div class="acts"><button v-for="q in v.detachements" :key="q.id" class="sm" :title="`Y placer ${gs.short(v.R[0])}`" @click="act.releverDetachement(q.id)">{{ q.hex }} ← {{ gs.two(gs.sel(v.R[0])) }}</button></div>
      </template>
      <p v-else>Aucun détachement candidat.</p>
    </template>
  </template>
</template>
