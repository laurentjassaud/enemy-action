<script setup>
// Solo allié : la table mène l'Allemand. Contenu principal selon la phase et l'impulsion.
import { computed, ref, watch } from 'vue'
import { useIA } from '../../../composables/ia.js'
import MiseEnPlace from './MiseEnPlace.vue'
import Ravitaillement from './Ravitaillement.vue'
import CarteAllemande from './CarteAllemande.vue'
import CommandeAllemande from './CommandeAllemande.vue'
import ActivationAllemande from './ActivationAllemande.vue'
import CarteCombat from './CarteCombat.vue'

const { t, PH, gs, act } = useIA()
const gi = computed(() => PH.gi)
const enImpulsion = computed(() => PH.ph === 3 && PH.imp > 0)
const allemande = computed(() => t.impSide(PH.imp) === 'G' && !!gi.value)
/** Commandes déjà exécutées de l'impulsion ; la dernière est affichée en grand une fois l'impulsion finie. */
const precedentes = computed(() => (gi.value.prev || []).slice(0, gi.value.st === 'done' ? -1 : undefined))
const soutien = computed(() => ['cmd', 'act'].includes(gi.value.st) && gi.value.sup != null ? gi.value.sup : null)
// hex attaqué par le joueur : repris de la dernière carte de défense tirée
const hexAttaque = ref('')
watch(() => PH.cb?.th, th => { hexAttaque.value = th || '' }, { immediate: true })
</script>

<template>
  <div v-if="PH.over" class="box"><b>{{ PH.over }}</b></div>
  <MiseEnPlace v-if="PH.ph < 0 && PH.su" />
  <Ravitaillement v-else-if="PH.ph === 2" />
  <template v-else-if="!enImpulsion">
    <h3>{{ PH.ph < 0 ? 'Mise en place' : t.PHN[PH.ph] }}</h3>
    <p>Le panneau dirige le camp allemand pendant la phase de commandement : il tire et choisit les cartes, active les formations, place les objectifs et teste les attaques. Vous déplacez les pions allemands sur la carte en suivant ses indications.</p>
  </template>

  <template v-else-if="allemande">
    <h3>Impulsion {{ PH.imp }} · allemande{{ gi.second ? ' (deuxième commande)' : '' }}</h3>
    <p v-if="gi.why" class="sub">{{ gi.why }}</p>
    <CarteAllemande v-for="(x, i) in precedentes" :key="i" :n="x.n" :sous="x.res || 'exécutée'" mini />
    <CarteAllemande v-if="gi.cmd != null" :n="gi.cmd" sous="commandement" />
    <div v-if="gi.st === 'sup'" class="box">
      <b>Soutien {{ gi.sup }} : {{ gs.cmdTxt(gi.se) }}</b>
      <p>Événement de commandement du soutien : appliquez-le et défaussez la carte ; s’il est impossible, la carte reste en soutien (8.1, 1).</p>
      <div class="acts"><button class="pri" @click="act.soutienApplique()">Événement appliqué</button><button @click="act.soutienImpossible()">Impossible : la carte reste</button></div>
    </div>
    <CommandeAllemande v-else-if="gi.st === 'cmd'" :key="gi.cmd + ':' + gi.i" />
    <ActivationAllemande v-else-if="gi.st === 'act'" />
    <template v-else>
      <div class="box ok">{{ gi.res }}</div>
      <p>Cliquez « Fin de l’impulsion allemande ».</p>
    </template>
    <template v-if="soutien != null">
      <h3>Carte de soutien</h3>
      <CarteAllemande :n="soutien" :sous="`tactique bonus : ${gs.tactiques(soutien, PH.day).T.join(' + ') || 'aucune'} (12.31)`" mini />
    </template>
  </template>

  <template v-else>
    <h3>Impulsion {{ PH.imp }} · alliée{{ PH.last ? ' (dernière du jour)' : '' }}</h3>
    <p>Jouez une carte (double-clic) pour une commande, ou passez. Séquence d’activation : 1. retirer les détachements adjacents (15.3) ; 2. mouvement ; 3. combats ; 4. positions améliorées ; 5. fin de la dispersion.<template v-if="PH.lastAct"> Formation activée à l’impulsion précédente : <b>{{ PH.lastAct }}</b> (6.4).</template></p>
    <h3>Vos attaques</h3>
    <div class="dice"><label>Hex allemand attaqué <input v-model="hexAttaque" size="5" placeholder="0812" inputmode="numeric"></label><button class="pri" @click="act.defense(hexAttaque)">Tirer la carte allemande (12.22)</button></div>
  </template>
  <CarteCombat v-if="enImpulsion && PH.cb" />
</template>
