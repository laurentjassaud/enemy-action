<script setup>
// Panneau de l'IA solo : fenêtre commune aux deux modes. Le contenu dépend du camp mené par la table.
import { ref, computed } from 'vue'
import { usePartie } from '../stores/partie.js'
import { useFenetreMobile } from '../composables/fenetre.js'
import PanneauAllie from './ia/alliee/PanneauAllie.vue'
import OutilsAllies from './ia/alliee/OutilsAllies.vue'
import PanneauAllemand from './ia/allemande/PanneauAllemand.vue'
import OutilsAllemands from './ia/allemande/OutilsAllemands.vue'

const p = usePartie(), t = p.t
const fen = ref(null), tete = ref(null)
const { style } = useFenetreMobile(fen, tete, { marge: 120, libererDroite: true })
const mode = t.ASOLO
  ? { nom: 'IA allemande', outils: 'Outils : défense allemande, marqueurs, dés', Panneau: PanneauAllemand, Outils: OutilsAllemands, lignes: Infinity }
  : { nom: 'IA alliée', outils: 'Outils : marqueurs, carte de combat, dés', Panneau: PanneauAllie, Outils: OutilsAllies, lignes: 40 }
const journal = computed(() => (p.PH.alog || []).slice(0, mode.lignes))
</script>

<template>
  <aside id="ai" ref="fen" :aria-label="mode.nom" :class="{ min: p.ui.iaReduite }" :style="style">
    <div id="aihead" ref="tete"><h2 id="aih">{{ mode.nom }}</h2><span id="aistat">{{ p.enCours ? t.GS.etat() : '' }}</span>
      <button id="aimin" aria-label="Réduire le panneau" @click="p.ui.iaReduite = !p.ui.iaReduite">{{ p.ui.iaReduite ? '+' : '–' }}</button></div>
    <div v-if="p.enCours" id="aibody">
      <div id="aimain"><component :is="mode.Panneau" /></div>
      <details id="aitools"><summary>{{ mode.outils }}</summary><div id="aitbody"><component :is="mode.Outils" /></div></details>
      <div id="ailog"><div v-for="(m, i) in journal" :key="journal.length - i">{{ m }}</div></div>
    </div>
  </aside>
</template>
