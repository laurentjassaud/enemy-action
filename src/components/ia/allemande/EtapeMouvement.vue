<script setup>
// Étape 3 : mouvement (9.2). Les méthodes dans l'ordre, puis toutes les unités actives de la carte.
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'
const { PH, gs, act } = useIA()
const mv = computed(() => gs.mouvement())
</script>

<template>
  <p>Méthodes dans l’ordre ; chaque unité ne bouge qu’une fois. Une unité déplacée sur la carte est grisée ; « reste » pour celles qui ne bougent pas.<template v-if="PH.day >= 17 && !gs.sansDetachements"> Une unité qui quitte un hex à valeur de tenue en le laissant vide y laisse un <b>détachement</b> (15.1, glisser depuis la réserve de marqueurs).</template></p>
  <template v-for="m in mv.methodes" :key="m.k">
    <p v-if="m.note" class="sub">{{ m.note }}</p>
    <div v-else class="mm">
      <b>{{ m.k }}</b> {{ m.o }} {{ m.t }}<template v-if="m.x">&nbsp;<span class="sub">{{ m.x }}</span></template>
      <div v-if="m.u.length"><button v-for="s in m.u" :key="s.id" class="sm" :title="`${gs.short(s)} · ${s.hex}`" @click="gs.centrer(s.id)">{{ gs.two(gs.sel(s)) }}<small class="dv">{{ gs.division(s) }}</small></button></div>
    </div>
  </template>
  <div class="ul">
    <LigneUnite v-for="s in mv.unites" :key="s.id" :s="s" :etat="gs.aBouge(s) ? 'did' : ''" :note="gs.noteMouvement(s)">
      <button class="sm" @click="act.reste(s.id)">{{ PH.gi.A.stay[s.id] ? 'annuler' : 'reste' }}</button>
    </LigneUnite>
  </div>
  <p v-if="mv.reste" class="sub">{{ mv.reste }} unité(s) encore à traiter.</p>
  <p class="sub">Restrictions 9.21 : ne pas quitter l’adjacence d’un hex PV allié faible, ne pas lever un encerclement, ne pas laisser un bourg ou le Westwall vide rejoint par le ravitaillement allié. Départage : plus près de l’objectif, puis le plus loin dans la direction du marqueur, puis le plus au nord (9.22).</p>
</template>
