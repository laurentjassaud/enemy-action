// Store de la partie : il crée la table du mode choisi sur la couverture et expose son état réactif.
// Le mode, le camp et le scénario sont lus une fois au chargement ; en changer recharge la page,
// comme dans la table HTML d'origine (chaque mode a son propre moteur).
import { defineStore } from 'pinia'
import { computed, watch } from 'vue'
import { creerTable, CLE_PREFS } from '../moteur/table.js'
import { creerSoloAllemand } from '../moteur/soloAllemand.js'
import { creerSoloAllie } from '../moteur/soloAllie.js'
import { plateaux } from '../moteur/donnees.js'

export const lirePrefs = () => {
  const PR = { mode: '2p', side: 'G', scen: '1' }
  try { const s = JSON.parse(localStorage.getItem(CLE_PREFS)); if (s) Object.assign(PR, s) } catch { /* prefs illisibles */ }
  return PR
}

export const usePartie = defineStore('partie', () => {
  const t = creerTable(lirePrefs())
  const { S, K, PH, C, undo, ui } = t
  const images = plateaux(t.PR.mode, t.PR.side)

  /** Branche le moteur solo, puis charge ou crée la partie (avant le premier affichage : les composants lisent le moteur). */
  const demarrer = () => {
    t.demarrer(t.ASOLO ? creerSoloAllie : t.SOLO ? creerSoloAllemand : null)
    // sauvegarde continue, avec les mêmes clés que la table HTML
    t.sauver(); watch([S, K, PH, C], () => t.sauver(), { deep: true })
  }

  const enCours = computed(() => PH.day != null)
  const titre = computed(() => 'Ardennes · ' + t.SCN.name + (t.ASOLO ? ' · solo allié' : t.SOLO ? ' · solo allemand' : ''))
  // unités en surbrillance : celles que l'IA active, sinon celles de la carte sélectionnée
  const actifsIA = computed(() => (t.SOLO && PH.day && t.GS.actifs) ? t.GS.actifs() : [])
  const actifs = computed(() => new Set(actifsIA.value.length || ui.selCard == null ? actifsIA.value : ui.actifsCarte))
  const descIA = computed(() => t.GS.description?.() ?? null)
  const barreIA = computed(() => (t.SOLO && PH.day && t.GS.bar) ? t.GS.bar() : {})
  const textePhase = computed(() => {
    if (!PH.day) return ''
    if (barreIA.value.phase) return barreIA.value.phase
    if (PH.end) return `${PH.day} déc. 1944 · partie terminée`
    let s = `${PH.day} déc. 1944 · ${PH.ph < 0 ? 'Mise en place' : t.PHN[PH.ph]}`
    if (PH.ph === 3 && PH.imp) s += ` · impulsion ${PH.imp} (${t.impSide(PH.imp) === 'G' ? 'allemande' : 'alliée'})`
    return s
  })
  /** Joueur actif : camp, nom, et mention de l'IA en solo ; null en fin de journée. */
  const actif = computed(() => {
    const s = t.joueurActif(); if (!s) return null
    return { camp: s, nom: s === 'G' ? 'Allemand' : 'Allié', ia: t.SOLO && s !== t.PR.side }
  })
  /** Bouton de fin de tour à deux joueurs : il nomme la phase et le camp qui la termine. */
  const finDeTour = computed(() => {
    if (t.SOLO || PH.end || !actif.value) return ''
    const g = actif.value.camp === 'G', m = g ? 'allemand' : 'allié', f = g ? 'allemande' : 'alliée'
    if (PH.ph === 3) return PH.imp ? `Fin de l’impulsion ${f}` : ''
    return { '-1': `Fin de la phase du setup ${m}`, 0: `Fin de la phase des réserves ${f}s`, 1: `Fin de la préparation des cartes ${f}s`, 2: `Fin du ravitaillement ${m}` }[PH.ph] || ''
  })
  /** La main ne sert qu'à partir de la phase de préparation des cartes. */
  const mainActive = computed(() => PH.ph >= 1)
  const texteSuivant = computed(() => finDeTour.value || barreIA.value.next || (PH.ph === 3 ? (PH.imp ? 'Impulsion suivante' : 'Première impulsion') : PH.ph === 4 ? (PH.over ? 'Terminer la partie' : 'Jour suivant') : 'Phase suivante'))
  const interdictionPossible = computed(() => !t.SOLO && PH.ph === 2 && PH.day >= 21 && !PH.interd)
  const limiteMain = computed(() => K.side && PH.day ? t.handLim(K.side, PH.day) : 0)

  /** Enregistre les choix de la couverture ; recharge si le mode, le camp ou le scénario changent. */
  const lancer = (choix, neuve) => {
    try { localStorage.setItem(CLE_PREFS, JSON.stringify(choix)) } catch { /* rien */ }
    const meme = choix.scen === t.SC && choix.mode === (t.SOLO ? 'solo' : '2p') && (!t.SOLO || choix.side === (t.ASOLO ? 'A' : 'G'))
    if (!meme) {
      if (neuve) t.effacerSauvegarde(choix.scen, choix.mode, choix.side)
      try { sessionStorage.setItem('eaa2p-auto', '1') } catch { /* rien */ }
      location.reload(); return false
    }
    Object.assign(t.PR, choix)
    if (neuve) t.newGame()
    if (neuve || !t.partieEnCours(t.SC, choix.mode, choix.side)) { K.side = t.SOLO ? choix.side : t.joueurActif() || 'G'; K.hide = false }
    ui.couverture = false
    return true
  }

  return { t, S, K, PH, C, undo, ui, images, demarrer, enCours, titre, actifs, textePhase, texteSuivant, actif, mainActive, interdictionPossible, limiteMain, lancer, descIA }
})
