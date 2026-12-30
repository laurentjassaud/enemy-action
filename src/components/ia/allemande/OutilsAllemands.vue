<script setup>
// Outils du solo allié : défense allemande, réserve de marqueurs, dépôts de carburant, dés.
import { computed, ref } from 'vue'
import { useIA } from '../../../composables/ia.js'
import { debutDeploiement } from '../../../composables/glisser.js'

const { PH, IMGS, gs, act } = useIA()
const hex = ref('')
const marqueurs = computed(() => gs.reserveMarqueurs())
const JOURS = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29]
function bas(e, x) { if (x.q) debutDeploiement(e, x.q.id, IMGS[x.img]) }
</script>

<template>
  <div class="dice"><label>Défense allemande : hex attaqué <input v-model="hex" size="5" placeholder="0812" inputmode="numeric"></label><button @click="act.defense(hex)">Tirer la carte allemande</button></div>
  <h3>Réserve de marqueurs</h3>
  <p class="sub">Glissez un marqueur sur la carte ; glissez un marqueur de la carte sur la zone pointillée pour le rendre.</p>
  <div class="pal"><img v-for="x in marqueurs" :key="x.img" :src="IMGS[x.img]" :alt="x.lbl" :title="x.lbl + (x.q ? '' : ' (épuisé)')" :class="{ vide: !x.q }" draggable="false" @pointerdown="bas($event, x)"></div>
  <div class="drop" data-zone="pool" data-lbl="réserve de marqueurs">Rendre un marqueur ici</div>
  <h3>Dépôts de carburant (13.52)</h3>
  <p class="sub">Jours du calendrier portant un dépôt (pas de contrôle de carburant ce jour-là) :</p>
  <div class="chk"><label v-for="d in JOURS" :key="d"><input type="checkbox" :checked="(PH.depot || []).includes(d)" @change="act.depot(d, $event.target.checked)">{{ d }}</label></div>
  <label class="chk"><input type="checkbox" :checked="!!PH.meuse" @change="act.meuseAtteinte($event.target.checked)">Une unité allemande a déjà atteint un hex bordé par la Meuse (méthode 1b)</label>
  <div class="dice"><label>Dé simple (d10)</label><button @click="act.lancerDe()">Lancer</button></div>
  <div id="dhist" class="ul"><div v-for="(x, i) in PH.dice || []" :key="i"><b>{{ x.r }}</b> · {{ x.lbl }} → {{ x.res }}</div></div>
</template>
