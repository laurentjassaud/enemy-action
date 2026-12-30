// Parties simulées du solo allemand (réparties en trois fichiers pour tourner en parallèle).
import { describe, it, expect, afterEach } from 'vitest'
import { fixerAlea } from '../src/lib/hasard.js'
import { jouer } from './aide/partie-simulee.js'

afterEach(() => fixerAlea())
describe('IA alliée du solo allemand', () => {
  for (const [scen, g, jours, faible] of [['1', 1, 2, false], ['5', 5, 2, false]]) it(`joue le scénario ${scen}${faible ? ' contre un Allemand affaibli' : ''} sans blocage ni pile interdite`, () => {
    const { stat } = jouer(scen, g, jours, faible)
    expect(stat.imp).toBeGreaterThan(2); if (faible) expect(stat.A).toBeGreaterThan(0)
  }, 60000)
})
