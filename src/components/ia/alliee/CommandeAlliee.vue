<script setup>
// Commande alliée en cours : événement, réserves, remplacements ou activation (8.0).
// Le parent remonte ce composant à chaque nouvelle commande : les cases cochées repartent de zéro.
import { computed, ref } from 'vue'
import { useIA } from '../../../composables/ia.js'
import LigneUnite from '../LigneUnite.vue'

const { PH, K, CARD, gs, act } = useIA()
const c = computed(() => CARD[PH.ai.n].sc[PH.ai.i]), f = computed(() => CARD[PH.ai.n].sf), r = computed(() => PH.ai.r || {})
const R = computed(() => gs.unites(r.value.R))
const proche = computed(() => r.value.g && gs.unite(r.value.g))
const coches = ref([...(r.value.R || [])])
</script>

<template>
  <div class="box">
    <template v-if="c.k === 'sp' || c.k === 'ev'">
      <b>{{ gs.cmdTxt(c) }}</b>
      <p>Appliquez l’événement (aide de jeu EVENTS &amp; TACTICS, section alliée).</p>
      <div class="acts"><button class="pri" @click="act.evenementApplique()">Événement appliqué</button><button @click="act.passerCommande()">Impossible → commande suivante</button></div>
    </template>

    <template v-else>
    <b>{{ gs.cmdTxt(c) }}</b>
    <p>La table joue cette commande : cliquez « Étape suivante ».</p>
    <details><summary>Jouer cette commande à la main</summary>
    <template v-if="c.k === 'dep' && !R.length">
      <b>Déployer les réserves</b>
      <p>Aucune unité de la formation en réserve. Une unité de la formation sur la carte est-elle <b>hors contact</b> (9.3) et redéployable par la méthode A ?</p>
      <div class="acts"><button class="pri" @click="act.reservesDeployees()">Oui, unité(s) redéployée(s)</button><button @click="act.passerCommande('aucune unité hors contact')">Non → commande suivante</button></div>
    </template>
    <template v-else-if="c.k === 'dep'">
      <b>Déployer les réserves (9.1, 9.2)</b> · une à une, {{ R.some(gs.estStrategique) ? 'réserves stratégiques d’abord (9.41), puis ' : '' }}par numéro de sélection croissant. Cliquez chaque pion, puis un hex de la carte.
      <p v-if="PH.day === 16"><b>16 décembre</b> : une seule unité au plus (4.13). Méthode A seulement.</p>
      <p v-else-if="PH.day === 17">Méthode A seulement (jusqu’au 17).</p>
      <p v-else>Ordre : méthode A pour la case des réserves, puis unités hors contact par la méthode A, puis méthode B pour les réserves restantes.</p>
      <p class="sub grand">Méthode A : position vide (HV cerclée) dans la zone du corps, ravitaillement traçable, unité allemande proche, pas de danger d’encerclement, pas une ville allemande, pas adjacente à une unité alliée à ZOC (sauf HV 5–6). Méthode B : sur une unité de la même division en communication et ravitaillée, sinon position à 3 hex d’une unité de l’armée et 4 hex d’une unité allemande. Plusieurs choix : 3 hex d’une unité de la division, du corps, de l’armée ; HV la plus forte ; la plus à l’ouest ; la plus proche d’une unité allemande.</p>
      <div class="ul"><LigneUnite v-for="s in R" :key="s.id" :s="s" /></div>
      <template v-if="gs.xxxAuxHexesFixes(R)">
        <p><b>XXX Corps (9.6)</b> : sans unité du XXX sur la carte et sans unité allemande proche d’un hex à l’ouest de la Meuse, placez les unités aux hexes fixes (9.61).</p>
        <div class="acts"><button @click="act.placerXXX()">Placer aux hexes fixes (9.61)</button></div>
      </template>
      <div class="acts"><button class="pri" @click="act.reservesDeployees()">Unité(s) déployée(s) → fin</button><button @click="act.passerCommande('aucune position valable')">Aucune placée → commande suivante</button></div>
    </template>

    <template v-else-if="c.k === 'exp'">
      <b>Accélérer les réserves (9.5)</b>
      <p>Unités du corps sur le calendrier du {{ PH.day + 1 }} : elles passent dans la case des réserves{{ K.G.deck.length <= 2 ? ' et, avec 2 cartes ou moins dans votre pioche, se déploient aussitôt sur la carte (9.51)' : '' }}.</p>
      <div class="ul"><LigneUnite v-for="s in R" :key="s.id" :s="s" /></div>
      <div class="acts"><button class="pri" @click="act.accelererReserves()">Avancer ces unités en réserve</button></div>
    </template>

    <template v-else-if="c.k === 'rp'">
      <b>{{ gs.cmdTxt(c) }}</b>
      <p>Unités réduites du corps, numéro décroissant. Seules les unités ravitaillées et capables de tracer leur ravitaillement regagnent un pas (17.11).</p>
      <div class="ul">
        <LigneUnite v-for="s in R" :key="s.id" :s="s"><label class="chk"><input v-model="coches" type="checkbox" :value="s.id">+1 pas</label></LigneUnite>
      </div>
      <div class="acts"><button class="pri" @click="act.remplacements(coches)">Appliquer les remplacements</button></div>
    </template>

    <template v-else-if="c.k === 'act'">
      <b>Activation (10.0)</b> · {{ r.U.length }} unité(s) en surbrillance verte{{ proche ? ` : toutes les unités alliées à 5 hex de ${gs.short(proche)} (hex ${proche.hex}), unité allemande la plus proche de ${f.cn}` : '' }}.
      <p>La formation s’active si au moins une unité est : derrière les lignes allemandes (10.8) ; en danger d’encerclement sans être encerclée ni dans un hex à PV ; hors contact (9.3) ; dispersée ; ou éligible à un marqueur IP (ravitaillée, hors bourg, ville ou IP){{ PH.day >= 19 ? ' ; ou proche d’une unité/pile allemande face à laquelle les Alliés proches ont au moins 2 contre 1' : '' }}.</p>
      <div class="acts"><button class="pri" @click="act.activer()">Critère rempli : activer</button><button @click="act.passerCommande('aucun critère d’activation')">Aucun critère → commande suivante</button></div>
    </template>
    </details>
    </template>
  </div>
</template>
