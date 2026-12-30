<script setup>
// Couverture : mode de jeu, camp et scénario ; reprise ou nouvelle partie.
import { reactive, computed, ref, watch, onMounted } from 'vue'
import { usePartie } from '../stores/partie.js'
import { useCamera } from '../stores/camera.js'

const p = usePartie(), cam = useCamera(), t = p.t
const choix = reactive({ mode: t.PR.mode, side: t.PR.side, scen: t.PR.scen })
const ouvert = computed(() => p.ui.couverture)
watch(ouvert, o => { if (o) Object.assign(choix, { mode: t.PR.mode, side: t.PR.side, scen: t.PR.scen }) })

const SCEN = [
  ['1', 'The Initial Assault', '16 déc. · 1 jour', 'Scénario d’initiation : l’assaut surprise du premier jour.'],
  ['2', 'The Allies Surprised', '16–18 déc. · 2–3 h', 'La recherche de la percée, recommandé en tournoi.'],
  ['3', 'The German Breakout', '16–21 déc. · 5 h', 'L’exploitation face à l’arrivée des réserves alliées.'],
  ['4', 'The Battle of the Bulge', '16–29 déc. · 10 h', 'La campagne complète.'],
  ['5', 'Crisis at the Meuse', '22–28 déc. · 6 h', 'La 5. Panzerarmee aux portes de la Meuse.'],
]
const solo = computed(() => choix.mode === 'solo')
const enCours = computed(() => t.partieEnCours(choix.scen, choix.mode, choix.side))
const indice = computed(() => {
  const k = choix.scen, ph = t.phaseSauvee(k, choix.mode, choix.side), sc = t.DATA.p2.scen[k], asl = solo.value && choix.side === 'A'
  if (enCours.value && ph) return `Partie en cours : ${ph.day} décembre, ${ph.ph < 0 ? 'mise en place' : t.PHN[ph.ph]}. « Nouvelle partie » remet ce scénario à zéro.`
  const vp0 = (asl ? t.DATA.as_ : solo.value ? t.DATA.gs : t.DATA.p2).scen[k].vp0
  return `${sc.name} : ${sc.start === sc.end ? sc.start + ' décembre' : sc.start + ' au ' + sc.end + ' décembre'}, ${vp0} PV allemands au départ${asl ? ' · règles Allied Solo' : solo.value ? ' · règles German Solo' : ''}.`
})
const confirmer = ref(false); let minuterie = 0
const demarrerBtn = ref(null)
function go(neuve) { if (p.lancer({ ...choix }, neuve)) requestAnimationFrame(() => cam.fit()) }
function nouvelle() {
  if (!confirmer.value) { confirmer.value = true; minuterie = setTimeout(() => { confirmer.value = false }, 3000); return }
  clearTimeout(minuterie); confirmer.value = false; go(true)
}
onMounted(() => { if (ouvert.value) demarrerBtn.value?.focus({ preventScroll: true }) })
</script>

<template>
  <div id="cover" role="dialog" aria-labelledby="ctitle" :class="{ off: !ouvert }">
    <div class="wrap"><div>
      <h1 id="ctitle"><small>La bataille des Ardennes · décembre 1944</small>Enemy Action: Ardennes</h1>
      <p class="lead">Le 16 décembre 1944, trois armées allemandes jaillissent de la forêt des Ardennes contre un front américain trop mince, avec la Meuse pour objectif. Chaque jour, les deux camps jouent tour à tour des cartes de commandement pour activer leurs formations, puis résolvent les combats en tirant des jetons de combat, sans dé ni table.</p>
      <ul class="facts"><li>Échelle <b>4 km par hex</b></li><li>Tour <b>1 jour</b></li><li>Unités <b>régiments et divisions</b></li><li>Durée <b>1 à 10 h</b></li></ul>
      <fieldset><legend><b>1</b>Mode de jeu</legend><div class="opts">
        <label class="opt"><input v-model="choix.mode" type="radio" name="mode" value="2p"><b>Deux joueurs</b><span>Sur le même écran, chacun son tour, mains masquées entre les impulsions.</span></label>
        <label class="opt"><input v-model="choix.mode" type="radio" name="mode" value="solo"><b>Solitaire</b><span>La table dirige le camp adverse : choisissez l’Allemand (règles German Solo) ou l’Allié (règles Allied Solo). Vous déplacez aussi les pions de l’adversaire selon ses consignes.</span></label>
      </div></fieldset>
      <fieldset><legend><b>2</b>Votre camp</legend><div class="opts">
        <label class="opt" id="optG"><input v-model="choix.side" type="radio" name="side" value="G"><b><span class="flag" style="background:#8a949b"></span>Allemand</b>
          <span>{{ solo ? 'Solo allemand : vous menez l’Allemand, la table dirige l’Allié (règles German Solo).' : 'Heeresgruppe B : percer, atteindre la Meuse, gagner des points de victoire.' }}</span></label>
        <label class="opt" id="optA"><input v-model="choix.side" type="radio" name="side" value="A"><b><span class="flag" style="background:#6f8f4e"></span>Allié</b>
          <span>{{ solo ? 'Solo allié : vous menez l’Allié, la table dirige le système allemand (règles Allied Solo).' : '1re et 3e Armées US, XXX Corps britannique : tenir, retarder, contre-attaquer.' }}</span></label>
      </div></fieldset>
      <fieldset><legend><b>3</b>Scénario</legend><div class="opts scen">
        <label v-for="[k, nom, duree, txt] in SCEN" :key="k" class="opt"><input v-model="choix.scen" type="radio" name="scen" :value="k"><b>{{ nom }}</b><em>{{ duree }}</em><span>{{ txt }}</span></label>
      </div></fieldset>
      <div class="go"><button id="cstart" ref="demarrerBtn" @click="go(false)">{{ enCours ? 'Reprendre la partie' : 'Commencer la partie' }}</button>
        <button v-if="enCours" id="cnew" @click="nouvelle">{{ confirmer ? 'Confirmer ?' : 'Nouvelle partie' }}</button></div>
      <p class="hint" id="chint">{{ indice }}</p>
    </div></div>
  </div>
</template>
