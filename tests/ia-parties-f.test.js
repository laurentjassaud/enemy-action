// Parties simulées du solo allié (réparties en trois fichiers pour tourner en parallèle).
import { describe, it, expect, afterEach } from 'vitest'
import { fixerAlea } from '../src/lib/hasard.js'
import { jouerAllie } from './aide/partie-allie.js'

afterEach(() => fixerAlea())
describe('IA allemande du solo allié', () => {
  for (const [scen, g, jours, faible] of [['4', 3, 2, false], ['5', 12, 1, false]]) it(`joue le scénario ${scen}${faible ? ' contre un Allié affaibli' : ''} sans blocage ni pile interdite`, () => {
    const { stat } = jouerAllie(scen, g, jours, faible)
    expect(stat.imp).toBeGreaterThan(1); expect(stat.G).toBeGreaterThan(0)
  }, 60000)
})
