<script setup>
// Impulsion du joueur allié : détachements à retirer et déclaration de ses attaques. La table défend l'Allemand.
import { computed, ref, watch } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'
import ChoixTactiques from './ChoixTactiques.vue'

const { PH, gs, act } = useIA()
const detachements = computed(() => gs.detachementsVoisins())
const cibles = computed(() => gs.attaquables())
const hex = ref(''), ids = ref([]), tactiques = ref([])
const cible = computed(() => cibles.value.find(x => x.hex === hex.value) || null)
watch(hex, () => { if (cible.value) gs.centrer(cible.value.def[0]); ids.value = [...(cible.value?.att || [])]; tactiques.value = [] })
watch(cible, c => { if (!c) hex.value = ''; else ids.value = ids.value.filter(i => c.att.includes(i)) })
function attaquer() { act.declarerAttaque({ hex: hex.value, ids: ids.value, tactiques: tactiques.value }); hex.value = '' }
</script>

<template>
  <template v-if="detachements.length">
    <h3>Détachements au contact</h3>
    <p>Au début de l’activation, retirez ceux qui touchent une unité que vous activez (15.3).</p>
    <div class="acts"><button v-for="h in detachements" :key="h" class="sm" @click="act.retirerDetachement(h)">Retirer {{ h }}</button></div>
  </template>
  <h3>Attaquer</h3>
  <p v-if="!cibles.length">Aucune de vos unités n’est au contact d’une pile allemande qu’elle puisse attaquer.</p>
  <template v-else>
    <p>Déplacez d’abord vos unités, puis choisissez la cible : la table tire la carte allemande et résout la défense.</p>
    <select v-model="hex" aria-label="Hex attaqué">
      <option value="">Choisir un hex…</option>
      <option v-for="x in cibles" :key="x.hex" :value="x.hex">{{ x.hex }} · {{ gs.unites(x.def).map(gs.short).join(', ') }}</option>
    </select>
    <template v-if="cible">
      <h3>Attaquants (unités activées seulement)</h3>
      <div class="ul"><LigneUnite v-for="s in gs.unites(cible.att)" :key="s.id" :s="s"><input v-model="ids" type="checkbox" :value="s.id" :aria-label="gs.short(s)"></LigneUnite></div>
      <h3>Cartes de tactique (12.3)</h3>
      <p class="sub grand">Avec Reinforce Battle, amenez d’abord le renfort au contact, puis cochez-le parmi les attaquants.</p>
      <ChoixTactiques :key="hex" v-model="tactiques" :cartes="gs.tactiquesA(false)" />
      <div class="acts"><button class="pri" :disabled="!ids.length" @click="attaquer()">Attaquer {{ hex }}</button></div>
    </template>
  </template>
</template>
