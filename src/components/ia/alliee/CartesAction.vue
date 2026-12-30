<script setup>
// Étape 2 de l'activation : les trois cartes Action et les unités de leur plage (10.2).
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import ImageCarte from '../ImageCarte.vue'
import LigneUnite from '../LigneUnite.vue'

const { PH, CARD, gs, act } = useIA()
const A = computed(() => PH.ai.A), c = computed(() => gs.AC[A.value.cs[A.value.ci]])
const bonus = computed(() => CARD[PH.ai.n].sf.tac || []), tactiques = computed(() => [...c.value.tac, ...bonus.value])
const candidats = computed(() => gs.candidatsAction())
const ontAgi = computed(() => gs.unites(A.value.u).filter(s => A.value.did[s.id]))
const ecartee = s => !!A.value.no[A.value.ci + ':' + s.id]
</script>

<template>
  <h3>2 · Cartes Action (10.2)</h3>
  <div class="tabs3"><button v-for="(n, i) in A.cs" :key="n" class="sm" :class="{ on: i === A.ci }" @click="act.choisirCarteAction(i)">{{ gs.two(n) }} · {{ gs.AC[n].ti }}</button></div>
  <p v-if="!c">Plus de carte Action disponible.</p>
  <template v-else>
    <div class="act3">
      <div class="acard nue">
        <ImageCarte :img="c.img" />
        <div>
          <div class="rng">{{ gs.two(c.a) }}–{{ gs.two(c.b) }} · ordre {{ c.a > c.b ? 'décroissant' : 'croissant' }}{{ c.off ? ' · offensive' : '' }}</div>
          <h4>{{ c.ti }}</h4>
          <p><b>Situation :</b> {{ c.si }}</p>
          <p><b>Action :</b> {{ c.ac }}</p>
          <div v-if="c.bl.length" class="bl">▸ {{ c.bl.join(' · ▸ ') }}</div>
          <div v-if="tactiques.length"><span v-for="(x, i) in tactiques" :key="i" class="tac">{{ x }}</span><template v-if="bonus.length">&nbsp;<span class="sub">(dont bonus de la carte de commandement, 13.34)</span></template></div>
        </div>
      </div>
      <p v-if="PH.day === 16" class="sub grand"><b>16 décembre (4.13)</b> : les unités alliées non mécanisées ne se déplacent que d’un hex ; la tactique Artillery ne compte pas.</p>
      <p class="sub grand">Vérifiez chaque unité dans l’ordre : la première dont la situation s’applique agit en entier (avec les unités empilées ou proches selon la carte), puis passez à la suivante.{{ tactiques.length || gs.estAttaque(c) ? ' Pour chaque attaque alliée, tirez aussi une carte alliée de tactique (13.3).' : '' }}</p>
      <div v-if="candidats.length" class="ul">
        <LigneUnite v-for="s in candidats" :key="s.id" :s="s" :etat="ecartee(s) ? 'no' : ''">
          <button class="sm pri" @click="act.agit(s.id)">agit</button><button class="sm" :class="{ on: ecartee(s) }" @click="act.nonConcernee(s.id)">non</button>
        </LigneUnite>
      </div>
      <p v-else>Aucune unité active restante dans cette plage.</p>
      <div class="acts">
        <button v-if="gs.estAttaque(c)" @click="act.carteCombat('att')">Carte alliée de tactique (attaque)</button>
        <button v-if="A.ci < A.cs.length - 1" class="pri" @click="act.choisirCarteAction(A.ci + 1)">Carte Action suivante</button>
        <button v-else class="pri" @click="act.etape(3)">Étape 3 : positions améliorées</button>
      </div>
    </div>
    <p v-if="ontAgi.length" class="sub">Ont agi : {{ ontAgi.map(gs.short).join(', ') }}</p>
  </template>
</template>
