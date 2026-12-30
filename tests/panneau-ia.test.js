// @vitest-environment jsdom
// Panneau de l'IA solo : les composants affichent l'état du moteur et déclenchent ses actions.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createApp, h, nextTick } from 'vue'
import { createPinia } from 'pinia'
import { usePartie } from '../src/stores/partie.js'
import AiPanel from '../src/components/AiPanel.vue'
import { glisse, annulerChoix } from '../src/composables/glisser.js'

let app, t, erreurs
function monter(side, scen) {
  localStorage.setItem('eaa2p-prefs', JSON.stringify({ mode: 'solo', side, scen }))
  document.body.innerHTML = '<div id="app"></div>'
  app = createApp({ setup() { const p = usePartie(); p.demarrer(); t = p.t; return () => h(AiPanel) } }).use(createPinia())
  erreurs = []; app.config.errorHandler = e => erreurs.push(e); app.config.warnHandler = m => erreurs.push(m)
  app.mount('#app')
}
const principal = () => document.getElementById('aimain')
const bouton = txt => [...document.querySelectorAll('#ai button')].find(b => b.textContent.includes(txt))
const cliquer = async txt => { const b = bouton(txt); expect(b, `bouton « ${txt} »`).toBeTruthy(); b.click(); await nextTick() }
const pion = id => t.S.find(s => s.id === id)
/** Pions d'un camp, hors marqueurs. */
const du = sd => t.S.filter(s => !t.byId[s.id].mk && t.byId[s.id].fm?.sd === sd)

beforeEach(() => localStorage.clear())
afterEach(() => { app.unmount(); expect(erreurs).toEqual([]) })

describe('solo allemand : panneau de l’IA alliée', () => {
  /** Place le panneau sur la première commande alliée du genre voulu. */
  const commande = (k, r) => {
    const c = Object.values(t.CARD).find(c => c.side === 'A' && c.sc?.some(x => x.k === k))
    Object.assign(t.PH, { ph: 3, imp: t.impSide(1) === 'A' ? 1 : 2, ai: { n: c.n, i: c.sc.findIndex(x => x.k === k), st: 'cmd', skip: {}, r } })
    return nextTick()
  }
  it('compte la CV de l’impulsion allemande', async () => {
    monter('G', '2'); for (let i = 0; i < 4; i++) t.suivant()
    await nextTick(); await cliquer('CV +1')
    expect(principal().querySelector('.cvbar > b').textContent).toBe('1')
  })
  it('tire la carte d’interdiction aérienne', async () => {
    monter('G', '4'); Object.assign(t.PH, { day: 22, ph: 2 }); t.completerMain(); await nextTick()
    await cliquer('Tirer la carte d’interdiction')
    expect(t.PH.int.n).toBeTypeOf('number')
    expect(principal().textContent).toMatch(/Carte \d+/)
  })
  it('ne remplace que les unités cochées', async () => {
    monter('G', '4'); const [a, b] = du('A').filter(s => s.loc === 'map' && t.byId[s.id].st?.length > 1); a.lv = b.lv = 1
    await commande('rp', { ok: 1, R: [a.id, b.id] })
    principal().querySelector('input[type=checkbox]').click(); await nextTick()
    await cliquer('Appliquer les remplacements')
    expect([pion(a.id).lv, pion(b.id).lv]).toEqual([1, 0])
  })
  it('place le XXX Corps aux hexes fixes', async () => {
    monter('G', '5'); t.PH.pend = null; const X = du('A').filter(s => t.byId[s.id].fm.co === 'XXX'); expect(X.length).toBeGreaterThan(0)
    X.forEach(s => { s.loc = 'res' }); await commande('dep', { ok: 1, R: X.map(s => s.id) })
    await cliquer('Placer aux hexes fixes')
    expect(X.some(s => s.loc === 'map')).toBe(true)
    expect(t.PH.ai.st).toBe('done')
  })
  it('joue l’impulsion alliée étape par étape et sait revenir en arrière', async () => {
    monter('G', '4'); Object.assign(t.PH, { day: 19, ph: 3, imp: 2, ai: { st: 'draw' } }); await nextTick()
    const avant = JSON.stringify([t.S, t.K, t.PH])
    await cliquer('Étape suivante'); expect(t.PH.ai.n).toBeTypeOf('number'); expect(principal().textContent).toMatch(/Carte \d+/)
    await cliquer('Annuler l’étape'); expect(JSON.stringify([t.S, t.K, t.PH])).toBe(avant)
    for (let i = 0; i < 60 && t.PH.ai.st !== 'done'; i++) await cliquer(bouton('Jouer toute') ? 'Jouer toute' : t.GS.attendEvenement() ? 'Événement appliqué' : 'Résoudre')
    expect(t.PH.ai.st).toBe('done')
  })
  it('résout une attaque du joueur', async () => {
    monter('G', '4'); Object.assign(t.PH, { day: 19, ph: 3, imp: 1 }); await nextTick()
    const c = t.GS.attaquables()[0], l = principal().querySelector('select[aria-label="Hex attaqué"]')
    l.value = c.hex; l.dispatchEvent(new Event('change')); await nextTick(); await nextTick()
    expect(principal().querySelectorAll('.ur input:checked')).toHaveLength(c.att.length)
    await cliquer('Attaquer ' + c.hex); expect(t.PH.cbt.hex).toBe(c.hex)
    for (let i = 0; i < 20 && t.PH.cbt.st !== 'fini'; i++) await cliquer(bouton('S’arrêter') ? 'S’arrêter' : '−1 pas')
    expect(t.PH.cbt.jetons.length).toBeGreaterThan(0)
    t.suivant(); expect(t.PH.log).not.toContain('combat en cours'); await cliquer('Combat terminé'); expect(t.PH.cbt).toBeNull()
  })
  it('complète une sauvegarde d’avant la réserve de marqueurs', () => {
    monter('G', '4'); const vieux = t.S.filter(s => s.loc !== 'pool').map(s => ({ ...s })); vieux[3].hex = '1111'
    localStorage.setItem('eaags-s4-pieces', JSON.stringify(vieux)); app.unmount(); monter('G', '4')
    expect(pion(vieux[3].id).hex).toBe('1111'); expect(t.S.some(s => s.loc === 'pool')).toBe(true)
  })
})

describe('solo allié : panneau de l’IA allemande', () => {
  /** Ouvre une activation à l'étape voulue avec les unités données. */
  const activation = (stage, u, plus = {}) => {
    Object.assign(t.PH, { ph: 3, imp: t.impSide(1) === 'G' ? 1 : 2, gi: { cmd: 35, sup: null, i: 0, skip: {}, st: 'act', A: { u, stage, ar: [], co: [], obj: {}, att: {}, chk: {}, stay: {}, dep: {}, ...plus } } })
    return nextTick()
  }
  it('affiche les cartes de mise en place', () => {
    monter('A', '2'); expect(principal().querySelectorAll('.ur')).toHaveLength(7)
  })
  it('affiche la réserve proposée pour un défenseur non détecté', async () => {
    monter('A', '4'); const s = du('G')[0]; s.loc = 'res'
    Object.assign(t.PH, { ph: 3, imp: t.impSide(1) === 'A' ? 1 : 2, gi: null, cb: { n: 35, mode: 'def', T: [], big: 0, match: 'une unité', R: [s.id], th: '0812' } })
    await nextTick()
    expect(principal().querySelector('.ur .nm').textContent).toContain(t.GS.short(s))
    principal().querySelector('.ur img').click()
    expect(glisse.depl).toMatchObject({ id: s.id, loc: 'res' }); annulerChoix()
  })
  it('applique les options cochées au test d’attaque', async () => {
    monter('A', '4'); const g = du('G').find(s => s.loc === 'map' && t.GS.nb(s.hex).some(h => du('A').some(a => a.loc === 'map' && a.hex === h)))
    await activation(4, [g.id])
    expect(t.GS.attaque()).toBeTruthy()
    const avant = t.GS.attaque().c.ds, th = t.GS.attaque().th
    principal().querySelector('.chk input').click(); await nextTick()
    expect(t.GS.attaque().th).toBe(th); expect(t.GS.attaque().c.ds).not.toBe(avant)
  })
  it('relève un détachement par une réserve', async () => {
    monter('A', '4'); t.PH.day = 21
    const d = t.S.find(q => q.loc === 'pool' && t.byId[q.id].pool === 'German_Detachment.png')
    du('G').filter(q => q.loc === 'map').slice(0, 6).forEach(q => { q.loc = 'res' })
    const libre = '4001'
    t.deployer(d.id, libre); await activation(3, du('G').filter(q => q.loc === 'res').map(q => q.id))
    await cliquer(libre + ' ←')
    expect(d.loc).toBe('pool'); expect(du('G').some(q => q.loc === 'map' && q.hex === libre)).toBe(true)
  })
  it('joue l’impulsion allemande étape par étape et sait revenir en arrière', async () => {
    monter('A', '5'); const avant = JSON.stringify([t.S, t.K, t.PH])
    await cliquer('Étape suivante'); expect(t.PH.gi.st).toBe('act')
    await cliquer('Annuler l’étape'); expect(JSON.stringify([t.S, t.K, t.PH])).toBe(avant)
    for (let i = 0; i < 80 && t.PH.gi.st !== 'done'; i++) await cliquer(['Jouer toute', 'Résoudre', '−1 pas', 'Reculer en', 'Événement appliqué', 'Fait'].find(x => bouton(x)))
    expect(t.PH.gi.st).toBe('done')
  })
  it('résout une attaque du joueur avec une carte de tactique', async () => {
    monter('A', '4'); Object.assign(t.PH, { day: 19, ph: 3, imp: t.impSide(1) === 'A' ? 1 : 2, gi: null }); t.K.A.hand.splice(0, 9, 24, 16); await nextTick()
    const c = t.GS.attaquables()[0], l = principal().querySelector('select[aria-label="Hex attaqué"]')
    l.value = c.hex; l.dispatchEvent(new Event('change')); await nextTick(); await nextTick()
    const k = principal().querySelector('.chk input'); k.checked = true; k.dispatchEvent(new Event('change'))
    const j = principal().querySelector('.joker select'); j.value = '0'; j.dispatchEvent(new Event('change')); await nextTick()
    await cliquer('Attaquer ' + c.hex); expect(t.PH.cbt.tacA).toEqual(['Tank Battalion', 'Airpower']); expect(t.K.A.hand).toEqual([])
    for (let i = 0; i < 20 && t.PH.cbt.st !== 'fini'; i++) await cliquer(bouton('S’arrêter') ? 'S’arrêter' : '−1 pas')
    await cliquer('Combat terminé'); expect(t.PH.cbt).toBeNull()
  })
  it('laisse un objectif en place, puis applique l’événement du soutien', async () => {
    monter('A', '4'); t.PH.ost['5'] = 3; const q = t.S.find(q => t.byId[q.id].obj === '5'); Object.assign(q, { loc: 'map', hex: '1125' })
    await activation(1, [], { ar: ['5'] }); await cliquer('Rien à faire')
    expect(t.PH.gi.A.obj['5']).toBe('reste en place')
    const n = t.K.G.deck.pop(); t.PH.gi = { cmd: 35, sup: n, se: { k: 'ev', nm: 'Consolidation' }, i: 0, skip: {}, st: 'sup' }; await nextTick()
    await cliquer('Événement appliqué')
    expect(t.K.G.dis).toContain(n); expect(t.PH.gi.sup).toBeNull()
  })
})

describe('pion hors carte du panneau', () => {
  it('se choisit d’un clic, un second clic annule', async () => {
    monter('A', '4'); const img = document.querySelector('#ai .pal img:not(.vide)')
    img.click(); await nextTick()
    expect(glisse.depl.loc).toBe('pool'); expect(img.classList).toContain('choisi')
    img.click(); expect(glisse.depl).toBeNull()
  })
})
