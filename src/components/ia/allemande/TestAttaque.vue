<script setup>
// Étape 5 : test d'attaque de l'unité de tête, cible par cible (9.5).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'

const { PH, gs, act } = useIA()
const a = computed(() => gs.attaque()), c = computed(() => a.value.c), o = computed(() => c.value.o)
const reserves = computed(() => gs.reservesPlacables())
const assaut = computed(() => PH.gi.sup != null && gs.tactiques(PH.gi.sup, PH.day).T.includes('Assault Coordination'))
const attaquants = computed(() => [...c.value.G, ...c.value.AC, ...c.value.R].map(q => gs.two(gs.sel(q))).join('+') || '—')
/** Options à cocher : modificateurs de la défense, puis conditions du combat. */
const options = computed(() => [
  ...c.value.mods.map(([k, txt, v, oui]) => ({ k, txt: `${v > 0 ? '+1' : '−1'} ${txt}`, oui: !!oui })),
  ...[['city', 'défenseur en ville (×2)'], ['riv', 'attaque à travers une rivière (moitié)'], ['elA', 'attaquants d’élite'], ['eld', 'défenseur d’élite'],
    ['vp', 'la cible est un hex PV'], ['tac', 'tactique du soutien applicable (−1)']].map(([k, txt]) => ({ k, txt, oui: !!o.value[k] })),
])
const peutLancer = computed(() => a.value.decision.k === 'roll' && !a.value.res)
const peutAttaquer = computed(() => a.value.decision.k === 'go' || a.value.res?.go === true)
const annulee = computed(() => a.value.decision.k === 'no' || a.value.res?.go === false)
</script>

<template>
  <p>Ordre croissant : chaque unité active d’au moins 2 pas, adjacente à un hex allié pas encore testé, mène un test. On compte les unités actives adjacentes à la cible qui n’ont pas attaqué{{ assaut ? ', les unités non actives adjacentes (Assault Coordination du soutien)' : '' }} et les réserves actives plaçables (9.5).</p>
  <p v-if="!a"><b>Plus aucun test d’attaque possible.</b></p>
  <div v-else class="box">
    <b>Unité de tête {{ gs.two(gs.sel(a.s)) }} · {{ gs.short(a.s) }}</b> ({{ a.s.hex }})
    <p>Cibles : <template v-for="x in a.cibles" :key="x.th"><button class="sm" :class="{ pri: x.th === a.th }" @click="act.cibler(x.th)">{{ x.th }} · {{ gs.rapport(x.c.ratio) }}</button>{{ ' ' }}</template><span class="sub">le meilleur rapport est testé (9.51)</span></p>
    <p>Allemands {{ c.gs }} ({{ attaquants }}{{ o.riv ? ', moitié pour la rivière' : '' }}) contre Alliés {{ c.ds }} en {{ a.th }} → <b>{{ gs.rapport(c.ratio) }}</b></p>
    <div class="chk"><label v-for="x in options" :key="a.th + x.k"><input type="checkbox" :checked="x.oui" @change="act.option(x.k, $event.target.checked)">{{ x.txt }}</label></div>
    <template v-if="reserves.length">
      <p>Réserves actives plaçables adjacentes (ravitaillement de réserve) :</p>
      <div class="chk"><label v-for="q in reserves" :key="a.th + q.id"><input type="checkbox" :checked="!!o.res?.[q.id]" @change="act.engagerReserve(q.id, $event.target.checked)">{{ gs.two(gs.sel(q)) }} {{ gs.short(q) }} ({{ gs.str(q) }})</label></div>
    </template>
    <p>{{ a.decision.t }}.</p>
    <p v-if="a.res"><b>{{ a.res.txt }}</b></p>
    <div class="acts">
      <button v-if="peutLancer" class="pri" @click="act.lancerTest(a.th)">Lancer le dé</button>
      <button v-if="peutAttaquer" class="pri" @click="act.attaquer(a.th)">Attaquer : tactique allemande</button>
      <button v-if="annulee" @click="act.annulerAttaque(a.th)">Attaque annulée → suivante</button>
    </div>
  </div>
</template>
