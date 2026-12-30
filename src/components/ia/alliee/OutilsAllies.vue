<script setup>
// Outils du solo allemand : cartes de combat, XXX Corps, tests aux dés et leurs derniers résultats.
import { computed, reactive } from 'vue'
import { useIA } from '../../../composables/ia.js'
import { choisirPion, glisse } from '../../../composables/glisser.js'

const { PH, IMGS, gs, act } = useIA()
const marqueurs = computed(() => gs.reserveMarqueurs())
function choisir(e, x) { if (x.q) choisirPion(e, x.q, IMGS[x.img]) }
const tenue = reactive({ hv: 2, pas: 2, riviere: false, encercles: false, retraiteCouteuse: false, dejaRecules: false })
const hv = reactive({ barrage: 2, reserve: 2 })
</script>

<template>
  <h3>Réserve de marqueurs</h3>
  <p class="sub">Cliquez un marqueur, puis un hex de la carte ; l’IA en tient compte. Glissez un marqueur de la carte sur la zone pointillée pour le rendre. Clic droit sur la pastille d’une unité : retirer cet état.</p>
  <div class="pal"><img v-for="x in marqueurs" :key="x.img" :src="IMGS[x.img]" :alt="x.lbl" :title="x.lbl + (x.q ? '' : ' (épuisé)')" :class="{ vide: !x.q, choisi: x.q && glisse.depl?.id === x.q.id }" draggable="false" @click="choisir($event, x)"></div>
  <div class="drop" data-zone="pool" data-lbl="réserve de marqueurs">Rendre un marqueur ici</div>
  <h3>Cartes de combat et dés</h3>
  <div class="acts"><button @click="act.carteCombat('def')">Carte de combat : défense alliée</button><button @click="act.carteCombat('att')">Carte de combat : attaque alliée</button></div>
  <label class="chk"><input type="checkbox" :checked="gs.xxxOK()" :disabled="PH.day >= 26" @change="act.libererXXX($event.target.checked)">XXX Corps libéré (une unité allemande adjacente à la Meuse, ou dès le 26 · 11.82)</label>
  <div class="dice"><label>Test de tenue (13.52) : HV <input v-model="tenue.hv" type="number" min="0" max="6"> pas <input v-model="tenue.pas" type="number" min="1" max="8"></label><button @click="act.testTenue(tenue)">Lancer</button></div>
  <div class="chk">
    <label><input v-model="tenue.riviere" type="checkbox">+2 attaquants tous de l’autre côté d’une rivière</label>
    <label><input v-model="tenue.encercles" type="checkbox">−3 encerclés ou hors communication</label>
    <label><input v-model="tenue.retraiteCouteuse" type="checkbox">+4 toute retraite coûterait un pas</label>
    <label><input v-model="tenue.dejaRecules" type="checkbox">+2 déjà reculés d’un hex</label>
  </div>
  <div class="dice">
    <label>Barrage routier (15.1) : HV de la position <input v-model="hv.barrage" type="number" min="0" max="6"></label><button @click="act.barrage(hv.barrage)">Lancer</button>
    <label>Réserve de barrage (15.3) : HV du barrage <input v-model="hv.reserve" type="number" min="0" max="6"></label><button @click="act.reserveBarrage(hv.reserve)">Lancer</button>
    <label>Destruction de pont (11.4) : 1–2 = pont détruit</label><button @click="act.pont()">Lancer</button>
    <label>Dé simple (d10)</label><button @click="act.lancerDe()">Lancer</button>
  </div>
  <div id="dhist" class="ul">
    <div v-for="(x, i) in PH.dice || []" :key="i" class="ur jet"><span class="roll">{{ x.kind }}</span><span>{{ x.lbl }}<br><b>{{ x.res }}</b></span></div>
  </div>
</template>
