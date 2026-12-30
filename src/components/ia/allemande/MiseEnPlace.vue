<script setup>
// Cartes de mise en place tirées pour chaque corps (3.0).
import { useIA } from '../../../composables/ia.js'
import ImageCarte from '../ImageCarte.vue'

const { PH, gs } = useIA()
const cartes = gs.SETUP
const consigne = p => p.map((n, i) => `${i === 0 ? 'carte' : i === 1 ? 'puis note 2' + cartes[p[0]].l : 'puis note 3'} ${cartes[n].co} ${cartes[n].l}`).join(' · ')
</script>

<template>
  <h3>Cartes de mise en place (3.0)</h3>
  <p>Pour chaque corps, appliquez l’illustration de la carte du dessus, puis la note <b>2</b> (lettre de la carte du dessus) de la deuxième et la note <b>3</b> de la troisième. Une unité alliée marquée d’un PV est éliminée (zone Éliminées) et compte pour les PV allemands.</p>
  <div class="ul">
    <div v-for="x in PH.su" :key="x.co" class="ur corps">
      <div class="pile"><ImageCarte v-for="n in x.p" :key="n" :img="cartes[n].img" :title="`Carte ${n}`" /></div>
      <div class="nm">{{ x.co }}<small>{{ consigne(x.p) }}</small></div>
    </div>
  </div>
</template>
