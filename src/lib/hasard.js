// Tirages au hasard. La source est injectable pour les tests.
let alea = Math.random
export const fixerAlea = f => { alea = f || Math.random }
export const hasard = () => alea()
export const melanger = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
export const tirerAuHasard = (arr, n) => { const out = []; for (let i = 0; i < n && arr.length; i++) out.push(arr.splice(Math.floor(alea() * arr.length), 1)[0]); return out }
export const d10 = () => 1 + Math.floor(alea() * 10)
