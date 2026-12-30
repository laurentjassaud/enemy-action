<script setup>
// Combat mené par la table : attaque de l'IA ou du joueur. Les décisions du joueur se prennent ici.
import { computed, ref } from 'vue'
import { useIA } from '../../composables/ia.js'
import LigneUnite from './LigneUnite.vue'
import ChoixTactiques from './allemande/ChoixTactiques.vue'

const { t, PH, gs, act } = useIA()
const joueur = t.ASOLO ? 'A' : 'G', IA = t.ASOLO ? 'l’Allemand' : 'l’Allié', attaqueIA = t.ASOLO ? 'Attaque allemande' : 'Attaque alliée'
const b = computed(() => PH.cbt), parIA = computed(() => b.value.sens !== joueur)
const surCarte = ids => gs.unites(ids).filter(s => s.loc === 'map')
const o = computed(() => t.ASOLO ? gs.optionsA() : gs.optionsG())
const cartes = computed(() => t.ASOLO ? gs.tactiquesA(true) : gs.tactiquesG())
const choix = ref(''), plus = ref([])
const jetons = computed(() => b.value.jetons.map(n => ({ n, face: b.value.faces?.[n], img: t.CH[n] })))
function defendre() { const [carte, tactique] = choix.value.split('|'); act.defendre(choix.value ? { carte: +carte, tactique } : {}) }
function defendreAllie() { act.defendre(plus.value); plus.value = [] }
</script>

<template>
  <div class="box combat">
    <b>{{ parIA ? attaqueIA : 'Votre attaque' }} · hex {{ b.hex }}</b>
    <div v-if="b.tacA.length"><span class="sub">Attaquant </span><span v-for="(x, i) in b.tacA" :key="i" class="tac">{{ x }}</span></div>
    <div v-if="b.tacD.length"><span class="sub">Défenseur </span><span v-for="(x, i) in b.tacD" :key="i" class="tac">{{ x }}</span></div>
    <template v-if="b.st !== 'fini'">
      <h3>Attaquants</h3><div class="ul"><LigneUnite v-for="s in surCarte(b.att)" :key="s.id" :s="s" /></div>
      <h3>Défenseurs</h3><div class="ul"><LigneUnite v-for="s in surCarte(b.def)" :key="s.id" :s="s" /></div>
    </template>

    <template v-if="b.st === 'tactique'">
      <h3>Votre tactique de défense (13.3)</h3>
      <p>Une carte au plus. Avec Reinforce Battle, amenez d’abord le renfort en {{ b.hex }}.</p>
      <select v-model="choix" aria-label="Carte de tactique">
        <option value="">Aucune carte</option>
        <template v-for="x in cartes" :key="x.n"><option v-for="nm in x.l" :key="nm" :value="`${x.n}|${nm}`">Carte {{ x.n }} · {{ nm }}</option></template>
      </select>
      <div class="acts"><button class="pri" @click="defendre()">Résoudre l’attaque</button></div>
    </template>

    <template v-else-if="b.st === 'defense'">
      <h3>Vos tactiques de défense (12.3)</h3>
      <p>Il faut au moins un défenseur ravitaillé et non dispersé. Avec Reinforce Battle ou Bug Out, déplacez d’abord vos pions sur la carte : la table lit leur position en résolvant l’attaque.</p>
      <ChoixTactiques v-model="plus" :cartes="cartes" />
      <div class="acts"><button class="pri" @click="defendreAllie()">Résoudre l’attaque</button></div>
    </template>

    <template v-else-if="b.st === 'plus'">
      <h3>Jetons de combat ({{ t.ASOLO ? '12.4' : '13.4' }})</h3>
      <p>{{ b.min }} jeton(s) tiré(s) : {{ b.net.D }} touche(s) sur {{ IA }}, {{ b.net.A }} sur vous. Vous pouvez en tirer jusqu’à {{ b.max - b.min }} de plus ; le nombre annoncé est tiré en entier.</p>
      <div class="acts"><button class="pri" @click="act.tirerEnPlus(0)">S’arrêter</button><button v-for="k in b.max - b.min" :key="k" @click="act.tirerEnPlus(k)">+{{ k }}</button></div>
    </template>

    <template v-else-if="(b.st === 'pertesG' || b.st === 'pertesA') && o">
      <h3>Touches sur vos unités : {{ o.reste }}</h3>
      <p v-if="o.exces">Trop d’unités dans l’hex : une unité doit perdre un pas.</p>
      <div class="acts">
        <button v-for="s in gs.unites(o.pas)" :key="s.id" @click="act.perdrePas(s.id)">{{ gs.short(s) }} : −1 pas</button>
        <button v-for="r in o.reculs" :key="r.hex" @click="act.reculer(r.hex)">Reculer en {{ r.hex }}{{ r.cout ? ' (−1 pas)' : '' }}</button>
        <button v-if="o.disperser" @click="act.disperserAttaquants()">Disperser les attaquants</button>
      </div>
    </template>

    <template v-if="b.jetons.length"><h3>Jetons tirés</h3>
      <div class="jetons"><img v-for="j in jetons" :key="j.n" :src="t.IMGS[j.face === 1 ? j.img.b : j.img.f]" :class="{ vide: j.face == null }" :alt="`Jeton ${j.n}`" :title="j.face == null ? 'Aucune situation ne s’applique' : 'Situation retenue'"></div>
    </template>
    <ul v-if="b.notes.length" class="notes"><li v-for="(m, i) in b.notes" :key="i">{{ m }}</li></ul>
    <div v-if="b.st === 'fini' && !parIA" class="acts"><button class="pri" @click="act.finirCombat()">Combat terminé</button></div>
  </div>
</template>
