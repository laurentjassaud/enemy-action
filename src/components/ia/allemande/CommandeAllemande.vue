<script setup>
// Commande allemande en cours : événement, remplacements, activation (8.1).
// Le parent remonte ce composant à chaque nouvelle commande : les cases cochées repartent de zéro.
import { computed, ref } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'

const { PH, CARD, gs, act } = useIA()
const c = computed(() => CARD[PH.gi.cmd].as.cmd[PH.gi.i]), r = computed(() => PH.gi.r || {})
const U = computed(() => gs.unites(r.value.U).sort(gs.asc)), R = computed(() => gs.unites(r.value.R))
const centre = computed(() => r.value.g && gs.unite(r.value.g))
const combien = loc => U.value.filter(s => s.loc === loc).length
const coches = ref([...(r.value.R || [])])
</script>

<template>
  <div class="box">
    <template v-if="c.k === 'sp' || c.k === 'ev'">
      <b>{{ gs.cmdTxt(c) }}</b>
      <p>Appliquez l’événement (aide EVENTS &amp; TACTICS, système allemand).</p>
      <div class="acts"><button class="pri" @click="act.evenementApplique()">Événement appliqué</button><button @click="act.passerCommande()">Impossible → commande suivante</button></div>
    </template>

    <template v-else-if="c.k !== 'one'">
    <b>{{ gs.cmdTxt(c) }}</b>
    <p>La table joue cette commande : cliquez « Étape suivante ».</p>
    <details><summary>Jouer cette commande à la main</summary>
    <template v-if="c.k === 'rp'">
      <p>Ordre décroissant des numéros (16.2). Les unités doivent tracer un ravitaillement de réserve.</p>
      <div class="ul"><LigneUnite v-for="s in R" :key="s.id" :s="s"><input v-model="coches" type="checkbox" :value="s.id" aria-label="Remplacer"></LigneUnite></div>
      <div class="acts"><button class="pri" @click="act.remplacements(coches)">Appliquer les remplacements</button><button @click="act.passerCommande()">Impossible → commande suivante</button></div>
    </template>

    <template v-else-if="c.k === 'act' && r.ok === 'waste'">
      <b>Activation gaspillée</b>
      <p>{{ r.why }} : la carte est défaussée sans effet (8.13).</p>
      <div class="acts"><button class="pri" @click="act.activationGaspillee()">Défausser la carte</button></div>
    </template>
    <template v-else-if="c.k === 'act'">
      <p v-if="centre">Centre : <b>{{ gs.short(centre) }}</b> en {{ centre.hex }}, {{ r.k }} unité(s) non entre crochets à 2 hex ou moins. Toutes les attaques bénéficient d’Artillery (12.35).</p>
      <p>{{ combien('map') }} unité(s) sur la carte, {{ combien('res') }} en réserve.</p>
      <div class="ul"><LigneUnite v-for="s in U" :key="s.id" :s="s" /></div>
      <div class="acts"><button class="pri" @click="act.activer()">Lancer l’activation</button></div>
    </template>
    </details>
    </template>

    <template v-else>
      <b>Activer une unité au choix (6.3)</b>
      <p>Choisissez l’unité allemande ravitaillée la mieux placée ; elle se déplace selon 9.2 mais n’attaque pas.</p>
      <div class="acts"><button class="pri" @click="act.evenementApplique()">Fait</button><button @click="act.passerCommande()">Impossible</button></div>
    </template>
  </div>
</template>
