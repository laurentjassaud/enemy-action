<script setup>
// Interdiction aérienne ou scénario 5 : défausse obligatoire d'une carte de CV maximale.
import { useIA } from '../../../composables/ia.js'
import CarteCommandement from './CarteCommandement.vue'
const { PH, gs, act } = useIA()
</script>

<template>
  <h3>{{ PH.pend.why === 'interd' ? 'Interdiction aérienne alliée (8.0)' : 'Crisis at the Meuse (19.5)' }}</h3>
  <CarteCommandement v-if="PH.int && PH.pend.why === 'interd'" :n="PH.int.n" sous="tirée pour l’interdiction" />
  <div class="box">Défaussez une carte de votre main de valeur de commandement maximale (<b>CV {{ gs.maxCV() }}</b>), au choix. La première impulsion allemande du jour est sautée.
    <div class="acts"><button v-for="n in gs.defaussables()" :key="n" @click="act.defausser(n)">Défausser la carte {{ n }}</button></div>
  </div>
</template>
