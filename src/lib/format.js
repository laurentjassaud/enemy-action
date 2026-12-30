export const deux = n => n == null || n === 99 ? '—' : String(n).padStart(2, '0')
export const dansDates = (r, d) => !r || (d >= r[0] && d <= r[1])
export const dates = r => r ? (r[0] === r[1] ? ` (le ${r[0]})` : ` (${r[0]}–${r[1]})`) : ''
export const PHASES = ['I. Phase des réserves', 'II. Préparation des cartes', 'III. Phase de ravitaillement', 'IV. Phase de commandement', 'V. Fin de journée']
