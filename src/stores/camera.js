// Caméra de la carte : déplacement, zoom à la molette ou au pincement, recentrage.
import { defineStore } from 'pinia'
import { reactive, computed } from 'vue'
import gsap from 'gsap'

export const useCamera = defineStore('camera', () => {
  const T = reactive({ x: 0, y: 0, s: 1 })
  const taille = reactive({ w: 1, h: 1 })   // dimensions de la carte (pixels de l'image)

  const fitS = () => Math.min(innerWidth / taille.w, innerHeight / taille.h)
  const fit = () => { gsap.killTweensOf(T); T.s = fitS(); T.x = (innerWidth - taille.w * T.s) / 2; T.y = (innerHeight - taille.h * T.s) / 2 }
  const zoomAt = (f, px, py) => {
    const ns = Math.min(4, Math.max(fitS() * 0.6, T.s * f)), k = ns / T.s
    T.x = px - (px - T.x) * k; T.y = py - (py - T.y) * k; T.s = ns
  }
  const toWorld = (cx, cy) => [(cx - T.x) / T.s, (cy - T.y) / T.s]
  /** Glisse la vue jusqu'à un point de la carte (animation GSAP). */
  const centrer = (x, y) => gsap.to(T, { x: innerWidth / 2 - x * T.s, y: innerHeight / 2 - y * T.s, duration: 0.6, ease: 'power2.out' })
  const transform = computed(() => `translate(${T.x}px,${T.y}px) scale(${T.s})`)

  return { T, taille, fitS, fit, zoomAt, toWorld, centrer, transform }
})
