<script setup>
// Carte allemande tirée pour un combat : tactique d'attaque ou défense (12.2, 12.3).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import CarteAllemande from './CarteAllemande.vue'
import LigneUnite from '../LigneUnite.vue'

const { PH, gs, act } = useIA()
const cb = computed(() => PH.cb), R = computed(() => gs.unites(cb.value.R))
const sous = computed(() => [cb.value.re && 'pioche épuisée : remélangée pour ce tirage (12.38)', cb.value.ret && 'retourne dans la pioche',
  cb.value.T.length ? cb.value.T.join(' + ') : 'aucune tactique ce jour', cb.value.big && cb.value.mode === 'att' && '+2 jetons'].filter(Boolean).join(' · '))
</script>

<template>
  <h3>{{ cb.mode === 'att' ? 'Tactique de l’attaque allemande' : 'Défense allemande' }}</h3>
  <CarteAllemande :n="cb.n" :sous="sous" mini />
  <template v-if="cb.mode === 'att'">
    <template v-if="cb.bonus">
      <p>Tactique bonus du soutien {{ cb.bonus.n }} : <b>{{ cb.bonus.t }}</b>, s’il apporte un avantage autre qu’un jeton (12.31) ; la carte de soutien est alors défaussée.</p>
      <div class="acts"><button class="sm" @click="act.bonusApplique()">Bonus appliqué : défausser le soutien</button></div>
    </template>
    <p v-if="PH.gi?.A?.big">Activation d’armée : Artillery en plus pour toutes les attaques, +1 jeton (12.35).</p>
    <p>Chaque tactique jouée par l’attaquant ajoute un tirage de jeton (12.3). Vous pouvez jouer vos cartes en tactiques de défense.</p>
  </template>
  <template v-else-if="cb.match">
    <p>La carte correspond à {{ cb.match }}. Si les défenseurs tracent un ravitaillement de réserve et ont moins de 4 pas : <b>défenseur non détecté</b> (12.22).</p>
    <template v-if="R.length">
      <div class="ul"><LigneUnite v-for="s in R" :key="s.id" :s="s" /></div>
      <p class="sub">Placez la première unité dans l’hex attaqué. Sinon la tactique s’applique.</p>
    </template>
    <p v-else>Aucune réserve éligible : la tactique s’applique (12.23).</p>
  </template>
  <p v-else>Pas de défenseur non détecté : la tactique s’applique si au moins un défenseur n’est pas dispersé (12.23).</p>
</template>
