<script setup>
// Solo allemand : la table mène l'Allié. Contenu principal selon la phase et l'impulsion.
import { computed } from 'vue'
import { useIA } from '../../../composables/ia.js'
import CarteCommandement from './CarteCommandement.vue'
import DefausseImposee from './DefausseImposee.vue'
import ImpulsionAllemande from './ImpulsionAllemande.vue'
import CommandeAlliee from './CommandeAlliee.vue'
import ActivationAlliee from './ActivationAlliee.vue'
import CarteCombat from './CarteCombat.vue'
import CombatEnCours from '../CombatEnCours.vue'
import EtapesIA from '../EtapesIA.vue'

const { t, PH, act } = useIA()
const enImpulsion = computed(() => PH.ph === 3 && PH.imp > 0)
const allemande = computed(() => t.impSide(PH.imp) === 'G')
const phaseInterdiction = computed(() => PH.ph === 2 && !PH.pend && (PH.day >= 21 || !!PH.int))
const ai = computed(() => PH.ai)
</script>

<template>
  <DefausseImposee v-if="PH.pend?.k === 'disc'" />
  <template v-if="phaseInterdiction">
    <h3>Interdiction aérienne (8.0)</h3>
    <CarteCommandement v-if="PH.int" :n="PH.int.n" :sous="PH.int.hit ? 'interdiction réussie' : 'sans effet'" />
    <div v-else class="box">Tirez d’abord votre main initiale, puis lancez le tirage allié.
      <div class="acts"><button class="pri" @click="act.tirerInterdiction()">Tirer la carte d’interdiction</button></div>
    </div>
  </template>

  <template v-if="!enImpulsion">
    <template v-if="PH.pend?.k !== 'disc' && !phaseInterdiction">
      <h3>{{ PH.ph < 0 ? 'Mise en place' : t.PHN[PH.ph] }}</h3>
      <p>Pendant la phase de commandement, la table joue l’Allié : elle tire ses cartes, déplace ses unités, mène ses attaques et défend contre les vôtres. Vous gardez la main sur vos tactiques, vos pertes et vos retraites.</p>
    </template>
  </template>
  <template v-else>
    <template v-if="allemande"><CombatEnCours v-if="PH.cbt" /><EtapesIA /><ImpulsionAllemande /></template>
    <template v-else>
      <h3>Impulsion {{ PH.imp }} · alliée{{ PH.last ? ' (dernière du jour)' : '' }}</h3>
      <template v-if="!ai || ai.st === 'draw'">
        <p>La table applique la première commande de la carte qui s’applique : événement spécial, déploiement des réserves, réserves accélérées, remplacements, activation, puis événement (8.0). Un événement vous est laissé : son texte n’est pas dans la table.</p>
        <EtapesIA />
      </template>
      <template v-else>
        <CarteCommandement v-if="ai.n != null" :n="ai.n" :sous="ai.second ? 'deuxième carte (8.2)' : ''" :mini="ai.st === 'act'" />
        <EtapesIA />
        <CombatEnCours v-if="PH.cbt" />
        <CommandeAlliee v-if="ai.st === 'cmd'" :key="ai.n + ':' + ai.i" />
        <ActivationAlliee v-else-if="ai.st === 'act'" />
        <template v-else-if="ai.st === 'done'">
          <div class="box ok">{{ ai.res }}</div>
          <div v-if="ai.more" class="acts">No Command : « Étape suivante » tire une deuxième carte (8.2).</div>
          <p v-else>Cliquez « Fin de l’impulsion alliée » dans la barre.</p>
        </template>
      </template>
    </template>
    <CarteCombat v-if="PH.cb" />
  </template>
</template>
