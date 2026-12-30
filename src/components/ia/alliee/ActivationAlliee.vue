<script setup>
// Activation d'une formation alliée en quatre étapes (10.0), jouée par la table : les trois cartes Action et l'état des unités.
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import ImageCarte from '../ImageCarte.vue'
import LigneUnite from '../LigneUnite.vue'

const { PH, CARD, gs } = useIA()
const ETAPES = ['Unités derrière les lignes allemandes (10.8)', 'Cartes Action (10.2)', 'Positions améliorées (10.1)', 'Fin de dispersion (10.1)']
const A = computed(() => PH.ai.A), c = computed(() => gs.AC[A.value.cs[A.value.ci]] || null)
const U = computed(() => gs.unites(A.value.u).filter(s => s.loc === 'map'))
const tactiques = computed(() => c.value ? [...c.value.tac, ...(CARD[PH.ai.n].sf.tac || [])] : [])
const note = s => A.value.did[s.id] ? 'a agi' : A.value.disp[s.id] || s.disp ? 'dispersée' : ''
</script>

<template>
  <div class="steps"><span v-for="i in 4" :key="i" :class="{ on: i <= A.stage }"></span></div>
  <h3>{{ A.stage }} · {{ ETAPES[A.stage - 1] }}</h3>
  <div class="tabs3"><span v-for="(n, i) in A.cs" :key="n" class="tac" :class="{ on: A.stage === 2 && i === A.ci }">{{ gs.two(n) }} · {{ gs.AC[n].ti }}</span></div>
  <div v-if="A.stage === 2 && c" class="act3">
    <div class="acard nue">
      <ImageCarte :img="c.img" />
      <div>
        <div class="rng">{{ gs.two(c.a) }}–{{ gs.two(c.b) }} · ordre {{ c.a > c.b ? 'décroissant' : 'croissant' }}{{ c.off ? ' · offensive' : '' }}</div>
        <h4>{{ c.ti }}</h4>
        <p><b>Situation :</b> {{ c.si }}</p>
        <p><b>Action :</b> {{ c.ac }}</p>
        <div v-if="c.bl.length" class="bl">▸ {{ c.bl.join(' · ▸ ') }}</div>
        <div v-if="tactiques.length"><span v-for="(x, i) in tactiques" :key="i" class="tac">{{ x }}</span></div>
      </div>
    </div>
  </div>
  <div class="ul"><LigneUnite v-for="s in U" :key="s.id" :s="s" :note="note(s)" :etat="A.did[s.id] ? 'did' : note(s) ? 'no' : ''" /></div>
</template>
