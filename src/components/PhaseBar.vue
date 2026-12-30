<script setup>
// Barre de phase : joueur actif, jour, phase, impulsion, points de victoire et commandes de la table.
import { ref } from 'vue'
import { usePartie } from '../stores/partie.js'
import { useCamera } from '../stores/camera.js'

const p = usePartie(), cam = useCamera(), t = p.t
const emit = defineEmits(['menu'])
const confirmer = ref(false); let minuterie = 0
function reinitialiser() {
  if (!confirmer.value) { confirmer.value = true; minuterie = setTimeout(() => { confirmer.value = false }, 3000); return }
  clearTimeout(minuterie); confirmer.value = false; t.newGame(); cam.fit()
}
const basculerIA = () => { p.ui.iaReduite = !p.ui.iaReduite }
</script>

<template>
  <div id="bar">
    <h1 id="btitle">{{ p.titre }}</h1>
    <p id="phase"><span v-if="p.actif" class="actif" :class="p.actif.camp" title="Joueur actif">{{ p.actif.nom }}{{ p.actif.ia ? ' (IA)' : '' }}</span>{{ p.textePhase }}</p>
    <p id="phdesc">{{ p.descIA ?? p.PH.log }}</p>
    <div class="row">
      <button id="next" class="go" :disabled="p.PH.end" @click="t.suivant()">{{ p.texteSuivant }}</button>
      <button v-if="p.interdictionPossible" id="interd" @click="t.interdiction()">Interdiction aérienne</button>
      <button v-if="t.SOLO" id="aib" @click="basculerIA">{{ t.ASOLO ? 'IA allemande' : 'IA alliée' }}</button>
      <span class="vp">PV allemands <button id="vpm" aria-label="Retirer un PV" @click="t.changerPV(-1)">−</button><b id="vpv">{{ p.PH.vp }}</b><button id="vpp" aria-label="Ajouter un PV" @click="t.changerPV(1)">+</button></span>
      <button id="calb" @click="p.ui.calOuvert = !p.ui.calOuvert">Calendrier</button>
      <button id="undo" :disabled="!p.undo.length" @click="t.annuler()">Annuler</button>
      <button id="unlock" @click="t.debloquer()">Nouvelle impulsion</button>
      <button id="fit" @click="cam.fit()">Recentrer</button>
      <button id="only" @click="p.ui.carteSeule = true">Carte seule</button>
      <button id="menu" @click="emit('menu')">Menu</button>
      <button id="chits" @click="p.ui.tasseOuverte = !p.ui.tasseOuverte">Jetons de combat</button>
      <button id="reset" class="warn" @click="reinitialiser">{{ confirmer ? 'Confirmer ?' : 'Réinitialiser' }}</button>
    </div>
  </div>
</template>
