<script setup>
// Calendrier : piste des jours et des PV, réserves des deux camps, OKW, von der Heydte, éliminées, sorties.
import { computed, reactive, ref, onMounted, onBeforeUnmount } from 'vue'
import { usePartie } from '../stores/partie.js'
import { useFenetreMobile } from '../composables/fenetre.js'
import { choisirPion, annulerChoix, glisse } from '../composables/glisser.js'
import BulleUnites from './BulleUnites.vue'
import JourCalendrier from './JourCalendrier.vue'

const p = usePartie(), t = p.t
const fen = ref(null), tete = ref(null), piste = ref(null)
const { style: styleFen } = useFenetreMobile(fen, tete)
const largeur = ref(900)
const mesurer = () => { largeur.value = piste.value?.clientWidth || 900 }

const jour = computed(() => p.PH.day)
const cal = computed(() => t.DATA.cal[jour.value] || {})
const VT = {
  '1': 'Victoire le 16 au soir : 8 PV ou plus = tactique allemande, 7 ou moins = tactique alliée (15.1).',
  '2': 'Victoire le 18 au soir : 26+ opérationnelle allemande · 18-25 tactique allemande · 11-17 tactique alliée · 10 ou moins opérationnelle alliée (15.2).',
  '3': 'Victoire possible le 20 (seuils du calendrier), sinon le 21 : 50+ stratégique allemande … 20 ou moins stratégique alliée (15.3).',
  '5': 'Chaque soir : 35 PV ou plus = opérationnelle allemande ; à partir du 24, 15 ou moins = opérationnelle alliée ; le 28 : 25+ tactique allemande, 21-24 nul, 20 ou moins tactique alliée (15.5).',
}
const resumeJour = computed(() => {
  const d = jour.value, c = cal.value; if (!d) return null
  if (t.SOLO) return t.GS.jourCalendrier(d)
  const vt = t.SC === '4' ? (c.vp ? `Ce soir : moins de ${c.vp[0]} PV = victoire ${c.vp[1]} alliée · ${d === 29 ? '' : 'plus de '}${c.vp[2]}${d === 29 ? ' PV ou plus' : ' PV'} = victoire ${c.vp[3]} allemande (15.4).` : 'Pas de vérification de victoire avant le 20 décembre (15.4).') : VT[t.SC]
  return { jour: d, regles: c.k, victoire: vt, faits: [{ txt: `artillerie fixe allemande : ${c.far}` }, { txt: `cartes suppl. : Allemand ${c.g}, Allié ${c.a}` }, { txt: `main alliée : ${c.h} (allemande : 7)` }] }
})
/** Pions et marqueur du jour posés sur l'image de la piste. */
const surPiste = computed(() => {
  const k = largeur.value / t.DATA.track.w, out = [], grp = {}
  const put = (src, x, y, sz, alt, cle, j) => out.push({ cle, j, src, alt, style: { left: (x - sz / 2) * k + 'px', top: (y - sz / 2) * k + 'px', width: sz * k + 'px', height: sz * k + 'px' } })
  for (const s of p.S.filter(s => s.loc === 'cal')) {
    const b = t.byId[s.id], bx = t.DATA.cal[s.day].box, pos = b.cal && b.day === s.day ? b.cal : [bx[0], bx[1]], key = pos.join(',')
    grp[key] = (grp[key] || 0) + 1; put(t.IMGS[b.img], pos[0] + (grp[key] - 1) * 5, pos[1] - (grp[key] - 1) * 5, 80, b.name, s.id, s.day)
  }
  const d = jour.value, c = cal.value
  if (c.box) { const tm = c.tm || [d === 16 ? 110 : c.box[0] - 50, c.box[1] + (d === 16 ? 2 : -10)]; put(t.IMGS[t.DATA.track.turn], tm[0], tm[1], 70, 'Marqueur du jour', 'jour') }
  return out
})
/** Jour survolé sur la piste : la bulle montre tous ses renforts, même ceux cachés dans les piles. */
const survol = reactive({ jour: null, x: 0, y: 0 })
const survoler = (e, u) => Object.assign(survol, { jour: u.j ?? null, x: e.clientX, y: e.clientY })
const attendues = computed(() => survol.jour == null ? [] : p.S.filter(s => s.loc === 'cal' && s.day === survol.jour))
const regle = (a, b) => t.SOLO ? b : a
const ZONES = computed(() => [
  { z: 'res', camp: 'G', titre: `Réserve allemande · cliquez une unité, puis un hex de la carte (${regle('11.1', '7.1 · 9.1')})`, lbl: 'réserve', depot: true, choisir: true, vide: 'Aucune unité allemande en réserve.' },
  { z: 'res', camp: 'A', titre: `Réserve alliée · cliquez une unité, puis un hex de la carte (${regle('11.1', '7.1 · 9.1')})`, lbl: 'réserve', depot: true, choisir: true, vide: 'Aucune unité alliée en réserve.' },
  { z: 'okw', titre: 'Réserve OKW · cliquez une unité, puis un hex de la carte', choisir: true, vide: 'Vide.' },
  { z: 'vdh', titre: 'Von der Heydte · quand l’événement est joué, cliquez l’unité, puis un hex de la carte', choisir: true, vide: 'Vide.' },
  { z: 'elim', titre: 'Unités éliminées · glissez-y un pion depuis la carte', lbl: 'éliminée', depot: true, vide: 'Glissez ici un pion de la carte pour l’éliminer.' },
  { z: 'exit', titre: `Unités sorties de la carte (${regle('7.8', '11.9')})`, lbl: 'sortie de la carte', depot: true, vide: 'Glissez ici une unité allemande qui quitte la carte (7.8).' },
])
const campDe = s => t.byId[s.id].fm?.sd === 'G' ? 'G' : 'A'
const dans = Z => p.S.filter(s => s.loc === Z.z && (!Z.camp || campDe(s) === Z.camp))
const court = s => t.pname(s).replace(/^(Allemand|US|Britannique) – /, '')
const retardee = (z, s) => z === 'res' && s.day && jour.value >= 18 && s.day <= jour.value - 2 && t.byId[s.id].fm.sd === 'G' ? `retardée (${regle('11.3', '7.3')})` : ''
const okwVisible = computed(() => p.S.some(s => s.loc === 'okw') && !p.PH.okw)
const okwTexte = computed(() => p.PH.okw ? `Réserve OKW libérée : ses unités arrivent le ${p.PH.okw}, ses 4 cartes entrent en jeu ce jour-là (${regle('11.4', '7.4')}).` : `Libérez-la quand une unité allemande ravitaillée est adjacente à la Meuse ou au-delà pendant la phase des réserves (${regle('11.4', '7.4')}).`)

const echap = e => { if (e.key !== 'Escape') return; if (glisse.depl) annulerChoix(); else p.ui.calOuvert = false }
let ro
onMounted(() => { addEventListener('keydown', echap); ro = new ResizeObserver(mesurer); ro.observe(piste.value); mesurer() })
onBeforeUnmount(() => { removeEventListener('keydown', echap); ro?.disconnect() })
</script>

<template>
  <div id="cal" ref="fen" role="dialog" aria-labelledby="calt" :class="{ open: p.ui.calOuvert, choix: !!glisse.depl }" :style="styleFen">
    <div id="calh" ref="tete"><h2 id="calt">Calendrier · décembre 1944</h2><button id="calx" aria-label="Fermer" @click="p.ui.calOuvert = false">×</button></div>
    <div id="calb2">
      <div id="track" ref="piste"><img class="bd" id="trkimg" :src="p.images.piste" alt="Calendrier et piste des PV allemands" draggable="false" @load="mesurer">
        <img v-for="u in surPiste" :key="u.cle" class="u" :src="u.src" :alt="u.alt" :style="u.style" draggable="false" @pointerenter="survoler($event, u)" @pointermove="survoler($event, u)" @pointerleave="survol.jour = null">
      </div>
      <h3>Le jour en cours</h3><JourCalendrier v-if="resumeJour" id="calday" :resume="resumeJour" />
      <template v-for="Z in ZONES" :key="Z.z + (Z.camp || '')">
        <h3>{{ Z.titre }}</h3>
        <div class="res" :id="'r' + Z.z + (Z.camp || '')" :data-zone="Z.depot ? Z.z : null" :data-lbl="Z.lbl">
          <template v-if="Z.choisir">
            <button v-for="s in dans(Z)" :key="s.id" class="rc choix" :disabled="t.vientDArriver(s)" :title="t.vientDArriver(s) ? 'Arrivée aujourd’hui du calendrier : pas encore disponible' : 'Cliquez, puis cliquez un hex de la carte'" @click="choisirPion($event, s, t.IMGS[t.imgOf(s)])">
              <img :src="t.IMGS[t.imgOf(s)]" :alt="t.pname(s)" draggable="false">{{ court(s) }}<em v-if="retardee(Z.z, s)">{{ retardee(Z.z, s) }}</em>
            </button>
          </template>
          <div v-for="s in Z.choisir ? [] : dans(Z)" :key="s.id" class="rc" :class="{ wait: Z.z === 'elim' || Z.z === 'exit' }">
            <img :src="t.IMGS[t.imgOf(s)]" :data-id="s.id" :alt="t.pname(s)" draggable="false">{{ court(s) }}<em v-if="retardee(Z.z, s)">{{ retardee(Z.z, s) }}</em>
          </div>
          <span v-if="!dans(Z).length" class="none">{{ Z.vide }}</span>
        </div>
        <p v-if="Z.z === 'okw'" class="later"><span id="okwtxt">{{ okwTexte }}</span> <button v-if="okwVisible" id="okwrel" class="mbtn2" @click="t.libererOKW()">Libérer la réserve OKW</button></p>
      </template>
    </div>
  </div>
  <BulleUnites v-if="p.ui.calOuvert && !glisse.depl" class="haute" par-camp :titre="`${survol.jour} décembre · ${attendues.length} renfort${attendues.length > 1 ? 's' : ''}`" :unites="attendues" :x="survol.x" :y="survol.y" />
</template>
