<script setup>
// Résumé du jour en cours : faits du calendrier, règles qui débutent ou finissent, conditions de victoire.
defineProps({
  /** { jour, faits: [{ txt, fort }], regles: [texte], victoire } ; `fort` est mis en valeur après `txt`. */
  resume: { type: Object, required: true },
})
</script>

<template>
  <div class="day"><b>{{ resume.jour }} décembre</b><template v-for="(f, i) in resume.faits" :key="i"> · {{ f.txt }}<b v-if="f.fort != null">{{ f.fort }}</b></template>
    <template v-if="resume.regles.length"><br>{{ resume.regles.join(' · ') }}</template>
    <template v-if="resume.victoire"><br>{{ resume.victoire }}</template>
  </div>
</template>
