<script setup>
// Étape 6 : retour en réserve (9.6).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'
const { gs, act } = useIA()
const candidates = computed(() => gs.retours())
</script>

<template>
  <p>Ordre croissant. Éligible si l’unité n’a ni bougé, ni attaqué, ni été placée depuis la réserve, est adjacente à une unité alliée, trace un ravitaillement de réserve, et laisse au moins 2 pas dans l’hex (3 dans un hex PV) (9.6).</p>
  <div v-if="candidates.length" class="ul">
    <LigneUnite v-for="{ s, pas } in candidates" :key="s.id" :s="s" :etat="pas >= 2 ? '' : 'no'" :note="`${pas} pas resteraient`">
      <button v-if="pas >= 2" class="sm" @click="act.retourEnReserve(s.id)">En réserve</button>
    </LigneUnite>
  </div>
  <p v-else>Aucune unité candidate.</p>
</template>
