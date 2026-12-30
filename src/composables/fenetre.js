// Fenêtre déplaçable par sa barre de titre (jetons, calendrier, panneau de l'IA).
import { ref, onMounted, onBeforeUnmount } from 'vue'

export function useFenetreMobile(fenetre, poignee, { marge = 80, libererDroite = false } = {}) {
  const style = ref({})
  let md = null
  const bas = e => {
    if (e.target.closest('button')) return
    const r = fenetre.value.getBoundingClientRect()
    style.value = { transform: 'none', left: r.left + 'px', top: r.top + 'px', ...(libererDroite ? { right: 'auto' } : {}) }
    md = { ox: e.clientX - r.left, oy: e.clientY - r.top }; poignee.value.setPointerCapture(e.pointerId)
  }
  const bouge = e => {
    if (!md) return
    style.value = { ...style.value, left: Math.max(0, Math.min(innerWidth - marge, e.clientX - md.ox)) + 'px', top: Math.max(0, Math.min(innerHeight - 40, e.clientY - md.oy)) + 'px' }
  }
  const haut = () => { md = null }
  onMounted(() => { const h = poignee.value; h.addEventListener('pointerdown', bas); h.addEventListener('pointermove', bouge); h.addEventListener('pointerup', haut) })
  onBeforeUnmount(() => { const h = poignee.value; if (!h) return; h.removeEventListener('pointerdown', bas); h.removeEventListener('pointermove', bouge); h.removeEventListener('pointerup', haut) })
  return { style }
}
