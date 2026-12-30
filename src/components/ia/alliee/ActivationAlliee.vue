<script setup>
// Activation d'une formation alliée en quatre étapes (10.0).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'
import CartesAction from './CartesAction.vue'

const { PH, gs, act } = useIA()
const A = computed(() => PH.ai.A), U = computed(() => gs.unites(A.value.u))
const inactives = computed(() => U.value.filter(s => !A.value.did[s.id] && !A.value.beh[s.id] && !A.value.disp[s.id]))
</script>

<template>
  <div class="steps"><span v-for="i in 4" :key="i" :class="{ on: i <= A.stage }"></span></div>

  <template v-if="A.stage === 1">
    <h3>1 · Unités derrière les lignes allemandes (10.8)</h3>
    <p>Une unité hors communication, hors bourg ou ville, et capable de bouger : 1) gagner un hex en communication alliée ; 2) sinon un hex du Westwall ; 3) sinon un bourg ou une ville ; 4) sinon jet de dé : 1 = recule d’un hex, 2–6 = placée sur le calendrier autant de jours plus loin, 7+ = rien.</p>
    <div class="ul">
      <LigneUnite v-for="s in U" :key="s.id" :s="s" :etat="A.beh[s.id] ? 'did' : A.disp[s.id] ? 'no' : ''">
        <button class="sm" :class="{ pri: A.beh[s.id] }" @click="act.derriereLesLignes(s.id)">{{ A.beh[s.id] ? 'a agi' : 'agit' }}</button>
        <button class="sm" :class="{ pri: A.disp[s.id] }" title="Unité dispersée : n’agit pas (10.73)" @click="act.disperser(s.id)">{{ A.disp[s.id] ? 'dispersée' : 'disp.' }}</button>
      </LigneUnite>
    </div>
    <div class="acts"><button @click="act.lancerDe()">Jet de dé (d10)</button><button class="pri" @click="act.etape(2)">Étape 2 : cartes Action</button></div>
  </template>

  <CartesAction v-else-if="A.stage === 2" />

  <template v-else-if="A.stage === 3">
    <h3>3 · Positions améliorées (10.1)</h3>
    <p>Placez un marqueur IP sur chaque unité active non dispersée qui n’a pas agi, sauf si son hex contient un bourg, une ville ou déjà un IP.</p>
    <div class="ul"><LigneUnite v-for="s in inactives" :key="s.id" :s="s" /><p v-if="!inactives.length">Aucune.</p></div>
    <div class="acts"><button class="pri" @click="act.etape(4)">Étape 4</button></div>
  </template>

  <template v-else>
    <h3>4 · Dispersion (10.1)</h3>
    <p>Retirez les marqueurs Dispersed des unités actives qui n’ont pas participé à une attaque pendant cette activation.</p>
    <div class="acts"><button class="pri" @click="act.finActivation()">Terminer l’activation</button></div>
  </template>
</template>
