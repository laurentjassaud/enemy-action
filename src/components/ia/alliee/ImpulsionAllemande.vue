<script setup>
// Impulsion du joueur allemand : CV jouée par rapport au niveau de commandement allié, déclaration de ses attaques.
import { computed, ref, watch } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'

const { PH, gs, act } = useIA()
const niveau = computed(() => gs.niveau()), cv = computed(() => PH.cv || 0)
const cibles = computed(() => PH.cbt ? [] : gs.attaquables())
const hex = ref(''), ids = ref([]), tac = ref([])
const cible = computed(() => cibles.value.find(x => x.hex === hex.value) || null)
const cartes = computed(() => gs.tactiquesG())
watch(hex, () => { if (cible.value) gs.centrer(cible.value.def[0]); ids.value = [...(cible.value?.att || [])]; tac.value = [] })
watch(cible, c => { if (!c) hex.value = ''; else ids.value = ids.value.filter(i => c.att.includes(i)) })
const prises = computed(() => tac.value.map(x => x.split('|')[0]))
function attaquer() {
  act.attaquer({ hex: hex.value, ids: ids.value, tactiques: tac.value.map(x => { const [n, nm] = x.split('|'); return { carte: +n, nm } }) }); hex.value = ''
}
</script>

<template>
  <h3>Impulsion {{ PH.imp }} · allemande</h3>
  <div class="cvbar" :class="{ full: cv >= niveau }">
    <b>{{ cv }}</b>
    <div>
      <div>CV jouée / niveau de commandement allié <b class="niv">{{ niveau }}</b></div>
      <div class="pips"><i v-for="i in Math.max(niveau, cv)" :key="i" :class="{ on: i <= cv }"></i></div>
    </div>
  </div>
  <p v-if="cv >= niveau">Niveau atteint : terminez la commande en cours, puis cliquez « Fin de l’impulsion allemande ».</p>
  <p v-else>Chaque carte jouée (double-clic, ou en tactique ci-dessous) ajoute sa CV. Sous le niveau, vous pouvez jouer une autre carte ou déclarer l’impulsion terminée.</p>
  <div class="acts"><button @click="act.changerCV(-1)">CV −1</button><button @click="act.changerCV(1)">CV +1</button></div>

  <template v-if="!PH.cbt">
    <h3>Attaquer</h3>
    <p v-if="!cibles.length">Aucune de vos unités n’est au contact d’une pile alliée qu’elle puisse attaquer.</p>
    <template v-else>
      <p>Déplacez d’abord vos unités, puis choisissez la cible : la table défend l’Allié (carte, tenue, retraite, pertes).</p>
      <select v-model="hex" aria-label="Hex attaqué">
        <option value="">Choisir un hex…</option>
        <option v-for="x in cibles" :key="x.hex" :value="x.hex">{{ x.hex }} · {{ gs.unites(x.def).map(gs.short).join(', ') }}</option>
      </select>
      <template v-if="cible">
        <h3>Attaquants (unités activées seulement)</h3>
        <div class="ul"><LigneUnite v-for="s in gs.unites(cible.att)" :key="s.id" :s="s"><input v-model="ids" type="checkbox" :value="s.id" :aria-label="gs.short(s)"></LigneUnite></div>
        <template v-if="cartes.length">
          <h3>Cartes de tactique</h3>
          <p class="sub grand">Par activation, pas plus de cartes que la CV de la carte qui active (13.33).</p>
          <div class="chk"><template v-for="x in cartes" :key="x.n"><label v-for="nm in x.l" :key="nm"><input v-model="tac" type="checkbox" :value="`${x.n}|${nm}`" :disabled="prises.includes(String(x.n)) && !tac.includes(`${x.n}|${nm}`)">{{ x.n }} · {{ nm }} (CV {{ x.cv }})</label></template></div>
        </template>
        <div class="acts"><button class="pri" :disabled="!ids.length" @click="attaquer()">Attaquer {{ hex }}</button></div>
      </template>
    </template>
  </template>
</template>
