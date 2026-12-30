<script setup>
// Menu du clic droit sur une unité qui vient d'être déployée depuis la réserve.
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { usePartie } from '../stores/partie.js'

const props = defineProps({ id: { type: String, required: true }, x: { type: Number, required: true }, y: { type: Number, required: true } })
const emit = defineEmits(['fermer'])
const { t } = usePartie()
const el = ref(null)
const style = computed(() => ({ left: Math.min(props.x, innerWidth - 230) + 'px', top: Math.min(props.y, innerHeight - 90) + 'px' }))
const aDesPas = computed(() => t.byId[props.id].st?.length > 1)
function choisir(action) { action(props.id); emit('fermer') }
const dehors = e => { if (!el.value?.contains(e.target)) emit('fermer') }
const echap = e => { if (e.key === 'Escape') { e.stopPropagation(); emit('fermer') } }
onMounted(() => { addEventListener('pointerdown', dehors, true); addEventListener('wheel', dehors, true); addEventListener('keydown', echap, true); el.value.querySelector('button').focus() })
onBeforeUnmount(() => { removeEventListener('pointerdown', dehors, true); removeEventListener('wheel', dehors, true); removeEventListener('keydown', echap, true) })
</script>

<template>
  <div id="menupion" ref="el" role="menu" :style="style" @contextmenu.prevent>
    <button role="menuitem" @click="choisir(t.replacer)">Replacer dans la réserve</button>
    <button v-if="aDesPas" role="menuitem" @click="choisir(id => t.changerPas(id, false))">Perdre un pas</button>
  </div>
</template>
