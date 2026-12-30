<script setup>
// Carte alliée tirée pour un combat : tactiques, réserves éligibles en défense (13.2, 13.3).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import CarteIA from '../CarteIA.vue'
import LigneUnite from '../LigneUnite.vue'

const { PH, CARD, gs, act } = useIA()
const cb = computed(() => PH.cb), c = computed(() => CARD[cb.value.n]), R = computed(() => gs.unites(cb.value.R))
</script>

<template>
  <h3>Carte alliée de combat</h3>
  <CarteIA :img="c.img" :titre="`Carte ${cb.n} · ${c.sf.lbl}`">
    <div>
      <span v-for="x in cb.T" :key="x" class="tac">{{ x }}</span><span v-if="!cb.T.length" class="sub">aucune tactique ce jour</span>
      <template v-if="cb.big && cb.mode === 'att'">&nbsp;<span class="tac">+2 jetons</span></template>
    </div>
    <div v-if="PH.day === 16 && cb.T.includes('Artillery')" class="sub">16 décembre : Artillery ne compte pas (4.13) ; Corps Artillery s’applique.</div>
    <template v-if="cb.mode === 'def'">
      <p class="aide">Défenseur non détecté (13.2) si la carte correspond à la formation d’un défenseur, que les défenseurs sont en communication, pas en danger d’encerclement et ont moins de 4 pas. Sinon, la tactique s’applique (13.21).</p>
      <template v-if="R.length">
        <div class="sub">Réserves éligibles (préférence : même division, puis même corps ; réserve avant unité hors contact, puis numéro le plus bas) :</div>
        <div class="ul"><LigneUnite v-for="s in R" :key="s.id" :s="s" /></div>
      </template>
      <div v-else class="sub">Aucune unité de cette formation en réserve : vérifiez les unités hors contact (9.3).</div>
    </template>
    <p v-else class="aide">Attaque alliée : la tactique s’ajoute à celles de la carte Action ; chaque tactique donne un jeton de combat de plus (13.34).</p>
    <div class="acts"><button class="sm" @click="act.fermerCombat()">Fermer</button></div>
  </CarteIA>
</template>
