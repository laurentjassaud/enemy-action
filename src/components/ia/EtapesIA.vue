<script setup>
// Boutons qui font jouer l'IA : une étape, toute l'impulsion, ou retour en arrière.
import { useIA } from '../../composables/ia.js'
const { t, gs, act } = useIA()
</script>

<template>
  <div class="acts etapes">
    <template v-if="gs.peutContinuer()">
      <button class="pri" @click="act.continuer()">Étape suivante</button>
      <button @click="act.toutJouer()">Jouer toute l’impulsion</button>
    </template>
    <button v-if="t.ui.iaAnnulables" title="Revenir avant la dernière étape" @click="act.annulerEtape()">Annuler l’étape</button>
  </div>
</template>
