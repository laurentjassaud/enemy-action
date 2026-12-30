<script setup>
// Table de jeu Enemy Action: Ardennes — assemblage des panneaux.
import { ref, watchEffect, onMounted, onBeforeUnmount } from 'vue'
import { usePartie } from './stores/partie.js'
import { useCamera } from './stores/camera.js'
import MapBoard from './components/MapBoard.vue'
import PhaseBar from './components/PhaseBar.vue'
import CardDock from './components/CardDock.vue'
import CardPreview from './components/CardPreview.vue'
import ChitModal from './components/ChitModal.vue'
import CalendarPanel from './components/CalendarPanel.vue'
import CoverScreen from './components/CoverScreen.vue'
import AiPanel from './components/AiPanel.vue'
import BigCard from './components/BigCard.vue'

const p = usePartie(), cam = useCamera(), t = p.t
const carte = ref(null)
cam.taille.w = t.MW; cam.taille.h = t.MH

// classes du <body> : la feuille de style d'origine s'en sert pour le mode solo et la carte seule
watchEffect(() => {
  const b = document.body.classList
  b.toggle('solo', t.SOLO); b.toggle('asolo', t.ASOLO); b.toggle('maponly', p.ui.carteSeule)
})
document.title = 'Enemy Action: Ardennes — table de jeu'

const echap = e => { if (e.key === 'Escape' && p.ui.carteSeule) p.ui.carteSeule = false }
p.demarrer()
onMounted(() => {
  cam.fit()
  // après un changement de mode depuis la couverture, la page rechargée s'ouvre directement sur la table
  let auto = null; try { auto = sessionStorage.getItem('eaa2p-auto'); sessionStorage.removeItem('eaa2p-auto') } catch { /* rien */ }
  if (auto) p.ui.couverture = false
  addEventListener('keydown', echap)
})
onBeforeUnmount(() => removeEventListener('keydown', echap))
</script>

<template>
  <MapBoard ref="carte" />
  <PhaseBar @menu="p.ui.couverture = true" />
  <ChitModal />
  <CardDock :centre-vue="() => carte.centreVue()" />
  <CardPreview />
  <CalendarPanel />
  <button id="back" title="Échap" @click="p.ui.carteSeule = false">Afficher l’interface</button>
  <CoverScreen />
  <BigCard />
  <AiPanel v-if="t.SOLO" />
</template>
