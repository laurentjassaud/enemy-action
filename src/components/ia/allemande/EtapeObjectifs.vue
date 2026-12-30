<script setup>
// Étape 2 : objectifs d'armée et de corps (9.1).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
const { t, IMGS, gs, act } = useIA()
const armees = computed(() => gs.objectifsArmee()), corps = computed(() => gs.objectifsCorps())
</script>

<template>
  <p>Vérifiez l’objectif de chaque armée concernée. Placé hors carte : jet sur la première table. Sur la carte : relocalisé si une unité allemande est <i>à portée</i> (proximate) ou à 2 hex au plus (9.11).</p>
  <div class="ul">
    <div v-for="o in armees" :key="o.a" class="ur objectif" :class="{ did: o.fait }">
      <img :src="IMGS[t.imgOf(o.q)]" alt="">
      <div class="nm" @click="gs.centrer(o.q.id)">{{ o.nom }}<small>{{ o.txt }}{{ o.fait ? ' · ' + o.fait : '' }}</small>
        <div v-if="!o.fait" class="acts" @click.stop>
          <button v-if="o.st === 0" class="sm pri" @click="act.deplacerObjectif(o.a)">Placer (1re table)</button>
          <template v-else-if="o.st >= 3">
            <button v-if="o.st === 3" class="sm" @click="act.objectifAtteint(o.a)">Une unité de l’armée y entre (9.15)</button>
            <button class="sm" @click="act.objectifEnPlace(o.a)">Rien à faire</button>
          </template>
          <button v-else-if="o.proche" class="sm pri" @click="act.deplacerObjectif(o.a)">Unité à 2 hex ou moins : relocaliser</button>
          <template v-else>
            <button class="sm" @click="act.deplacerObjectif(o.a)">Une unité peut l’atteindre : relocaliser</button>
            <button class="sm" @click="act.objectifEnPlace(o.a)">Reste en place</button>
          </template>
        </div>
      </div>
    </div>
  </div>
  <p v-for="o in corps" :key="o.c">Objectif du {{ o.c }} Corps :
    <template v-if="o.st === 'on'">en {{ o.hex }}<template v-if="o.reste"> (unités alliées à 3 hex ou moins : il reste)</template><template v-else> — <b>plus aucune unité alliée à 3 hex : retiré</b></template></template>
    <template v-else>{{ o.st === 'gone' ? 'retiré définitivement' : 'placé à la première activation du corps' }}</template> (9.13).</p>
</template>
