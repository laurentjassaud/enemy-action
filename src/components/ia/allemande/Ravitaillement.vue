<script setup>
// Phase de ravitaillement (13.0) et interdiction aérienne jouée par l'Allié (5.1).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
const { PH, K, gs, act } = useIA()
const airpower = computed(() => gs.cartesAirpower())
</script>

<template>
  <h3>Phase de ravitaillement</h3>
  <p>{{ PH.day >= 18 && !gs.sansDetachements ? '1. Génération des détachements (15.5) : chaque détachement et bourg allemand ravitaillés des deux côtés génère un détachement dans un hex de tenue vide à 2 hex, non adjacent à une unité alliée ; puis un détachement sur chaque hex Westwall vide atteint par les deux ravitaillements. ' : '' }}2. Ravitaillement des unités{{ PH.day >= 19 ? ' des deux camps' : ' alliées' }} (13.1) ; 3. marqueurs Low Supply → Out of Supply → Isolated (13.2).</p>
  <h3>Interdiction aérienne (5.1)</h3>
  <div v-if="PH.interd" class="box ok">Interdiction jouée : la première impulsion allemande est sautée.</div>
  <template v-else>
    <p>Jouez un événement de commandement Airpower de votre main : les deux premières cartes de la pioche allemande sont défaussées et la première impulsion allemande du jour est sautée.</p>
    <div class="acts"><button v-for="n in K.A.hand" :key="n" class="sm" :class="{ pri: airpower.includes(n) }" @click="act.airpower(n)">Carte {{ n }}</button></div>
    <p class="sub">Les boutons en surbrillance portent Airpower ; vérifiez sur la carte.</p>
  </template>
</template>
