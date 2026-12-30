<script setup>
// Impulsion du joueur allemand : CV jouée par rapport au niveau de commandement allié, carte alliée de combat.
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
const { PH, gs, act } = useIA()
const niveau = computed(() => gs.niveau()), cv = computed(() => PH.cv || 0)
</script>

<template>
  <h3>Impulsion {{ PH.imp }} · allemande</h3>
  <div class="cvbar" :class="{ full: cv >= niveau }">
    <b>{{ cv }}</b>
    <div>
      <div>CV jouée / niveau de commandement allié <b class="niv">{{ niveau }}</b></div>
      <div class="pips"><i v-for="i in Math.max(niveau, cv)" :key="i" :class="{ on: i <= cv }"></i></div>
    </div>
  </div>
  <p v-if="cv >= niveau">Niveau atteint : terminez la commande en cours, puis cliquez « Fin de l’impulsion allemande ».</p>
  <p v-else>Chaque carte jouée (double-clic, y compris en tactique de combat) ajoute sa CV. Sous le niveau, vous pouvez jouer une autre carte ou déclarer l’impulsion terminée.</p>
  <div class="acts"><button @click="act.changerCV(-1)">CV −1</button><button @click="act.changerCV(1)">CV +1</button></div>
  <h3>Vos attaques</h3>
  <p>Étape 3 d’une attaque allemande : tirez une carte alliée si au moins un défenseur est ravitaillé (13.2){{ PH.day === 16 && PH.first ? ' — pas pendant la 1re impulsion du 16' : '' }}.</p>
  <div class="acts"><button class="pri" @click="act.carteCombat('def')">Carte alliée pour ce combat</button></div>
</template>
