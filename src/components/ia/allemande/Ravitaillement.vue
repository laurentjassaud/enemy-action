<script setup>
// Phase de ravitaillement (13.0) et interdiction aérienne jouée par l'Allié (5.1).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
const { PH, K, gs, act } = useIA()
const airpower = computed(() => gs.cartesAirpower())
</script>

<template>
  <h3>Phase de ravitaillement</h3>
  <p>La table a vérifié le ravitaillement {{ PH.day >= 19 ? 'des deux camps' : 'des unités alliées' }} et des barrages{{ PH.day >= 18 && !gs.sansDetachements ? ', après avoir généré les détachements allemands (15.5)' : '' }}. Le détail est dans le journal ci-dessous ; une pastille marque chaque unité mal ravitaillée (clic droit pour la retirer).</p>
  <h3>Interdiction aérienne (5.1)</h3>
  <div v-if="PH.interd" class="box ok">Interdiction jouée : la première impulsion allemande est sautée.</div>
  <template v-else>
    <p>Jouez un événement de commandement Airpower de votre main : les deux premières cartes de la pioche allemande sont défaussées et la première impulsion allemande du jour est sautée.</p>
    <div class="acts"><button v-for="n in K.A.hand" :key="n" class="sm" :class="{ pri: airpower.includes(n) }" @click="act.airpower(n)">Carte {{ n }}</button></div>
    <p class="sub">Les boutons en surbrillance portent Airpower ; vérifiez sur la carte.</p>
  </template>
</template>
