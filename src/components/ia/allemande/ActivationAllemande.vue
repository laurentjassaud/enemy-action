<script setup>
// Activation d'une formation allemande : les huit étapes (9.0).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import EtapeObjectifs from './EtapeObjectifs.vue'
import EtapeMouvement from './EtapeMouvement.vue'
import EtapeDetachements from './EtapeDetachements.vue'
import TestAttaque from './TestAttaque.vue'
import EtapeRetour from './EtapeRetour.vue'

const { PH, gs, act } = useIA()
const A = computed(() => PH.gi.A)
const barrages = computed(() => A.value.stage === 0 ? gs.barrages() : [])
const ameliorables = computed(() => A.value.stage === 6 ? gs.hexAmeliorables() : [])
const disperses = computed(() => A.value.stage === 7 ? gs.hexDisperses() : [])
</script>

<template>
  <div class="tabs3"><button v-for="(x, i) in gs.ETAPES" :key="i" class="sm" :class="{ on: A.stage === i }" :title="x" @click="act.etape(i)">{{ i + 1 }}</button></div>
  <div class="act3">
    <h4>{{ A.stage + 1 }} · {{ gs.ETAPES[A.stage] }}</h4>
    <p v-if="A.only"><b>Aucune unité active sur la carte</b> : placez les réserves actives sur la carte selon 9.42 (dans un hex vide, ravitaillé, à 3 hex au plus d’une unité ravitaillée de la même armée, le plus près possible de l’objectif), au lieu des étapes ci-dessous.</p>

    <template v-if="A.stage === 0">
      <template v-if="barrages.length">
        <p>{{ barrages.length }} barrage(s) adjacent(s) aux unités actives : {{ barrages.map(q => q.hex).join(', ') }}.</p>
        <div class="acts"><button @click="act.retirerBarrages()">Retirer ces barrages</button></div>
      </template>
      <p v-else>Aucun barrage allié adjacent aux unités actives.</p>
    </template>
    <EtapeObjectifs v-else-if="A.stage === 1" />
    <EtapeMouvement v-else-if="A.stage === 2" />
    <EtapeDetachements v-else-if="A.stage === 3" />
    <TestAttaque v-else-if="A.stage === 4" />
    <EtapeRetour v-else-if="A.stage === 5" />
    <template v-else-if="A.stage === 6">
      <p v-if="PH.day < 20">Pas de positions améliorées allemandes avant le 20.</p>
      <template v-else>
        <p>Un marqueur IP sur chaque unité ou pile active qui n’a ni bougé, ni attaqué, ni été déployée ; jamais en bourg ou ville (liste des bourgs connue de la table : vérifiez les autres) (9.7).</p>
        <template v-if="ameliorables.length">
          <p>{{ ameliorables.join(', ') }}</p>
          <div class="acts"><button @click="act.placerPositions()">Placer {{ ameliorables.length }} IP</button></div>
        </template>
        <p v-else>Aucun hex éligible.</p>
      </template>
    </template>
    <template v-else-if="A.stage === 7">
      <template v-if="disperses.length">
        <p>Marqueurs Dispersé sur des unités actives : {{ disperses.join(', ') }}.</p>
        <div class="acts"><button @click="act.retirerDispersion()">Les retirer</button></div>
      </template>
      <p v-else>Aucun marqueur Dispersé sur les unités actives.</p>
    </template>

    <div class="acts"><button class="pri" @click="act.etapeSuivante()">{{ A.stage < 7 ? 'Étape suivante' : 'Terminer l’activation' }}</button></div>
  </div>
</template>
