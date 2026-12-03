import type { RefObject } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger, useGSAP)

export const useHomeMotion = (scope: RefObject<HTMLElement | null>) => {
  useGSAP(() => {
    const mm = gsap.matchMedia()

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const intro = gsap.timeline({ defaults: { ease: 'power4.out' } })
      intro
        .from('.hero2-kicker', { autoAlpha: 0, y: 18, duration: 0.55 })
        .from('.hero2-line > span', { yPercent: 115, rotation: 2.5, duration: 0.9, stagger: 0.09 }, '-=.28')
        .from('.hero2-body, .hero2-actions, .hero2-sources', { autoAlpha: 0, y: 22, duration: 0.6, stagger: 0.09 }, '-=.48')
        .from('.mix-card', { autoAlpha: 0, y: 70, rotation: 0, scale: 0.9, duration: 0.85, stagger: 0.09 }, '-=.75')
        .from('.hero2-scroll', { autoAlpha: 0, y: 12, duration: 0.45 }, '-=.3')

      gsap.to('.mix-card-a', {
        yPercent: -13,
        rotation: -13,
        ease: 'none',
        scrollTrigger: { trigger: '.hero2', start: 'top top', end: 'bottom top', scrub: 0.7 },
      })
      gsap.to('.mix-card-c', {
        yPercent: 18,
        rotation: 13,
        ease: 'none',
        scrollTrigger: { trigger: '.hero2', start: 'top top', end: 'bottom top', scrub: 0.7 },
      })

      gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((element) => {
        gsap.from(element, {
          autoAlpha: 0,
          y: 36,
          duration: 0.65,
          ease: 'power3.out',
          scrollTrigger: { trigger: element, start: 'top 86%', toggleActions: 'play none none reverse' },
        })
      })

      gsap.utils.toArray<HTMLElement>('[data-stagger]').forEach((element) => {
        gsap.from(element.children, {
          autoAlpha: 0,
          y: 28,
          duration: 0.55,
          stagger: 0.07,
          ease: 'power3.out',
          scrollTrigger: { trigger: element, start: 'top 82%' },
        })
      })

      const steps = gsap.utils.toArray<HTMLElement>('.signal-copy-step')
      if (window.matchMedia('(min-width: 801px)').matches) {
        gsap.set(steps, { autoAlpha: 0, y: 30 })
        gsap.set(steps[0], { autoAlpha: 1, y: 0 })

        const signal = gsap.timeline({
          scrollTrigger: {
            trigger: '.signal-story',
            start: 'top top',
            end: '+=2400',
            pin: '.signal-stage',
            scrub: 0.8,
            anticipatePin: 1,
          },
        })
        signal
          .to('.signal-orbit-primary', { rotation: 150, scale: 1.24, ease: 'none' }, 0)
          .to('.signal-orbit-secondary', { rotation: -110, scale: 0.82, ease: 'none' }, 0)
          .to('.signal-record-one', { xPercent: -125, yPercent: -85, rotation: -20, ease: 'none' }, 0)
          .to('.signal-record-two', { xPercent: 95, yPercent: -25, rotation: 15, ease: 'none' }, 0)
          .to(steps[0], { autoAlpha: 0, y: -28, duration: 0.18 }, 0.26)
          .to(steps[1], { autoAlpha: 1, y: 0, duration: 0.2 }, 0.34)
          .to('.signal-center', { scale: 1.2, rotation: 90, ease: 'none' }, 0.35)
          .to('.signal-record-one', { xPercent: -35, yPercent: 80, rotation: 7, ease: 'none' }, 0.4)
          .to('.signal-record-two', { xPercent: 120, yPercent: 80, rotation: -10, ease: 'none' }, 0.4)
          .to(steps[1], { autoAlpha: 0, y: -28, duration: 0.18 }, 0.66)
          .to(steps[2], { autoAlpha: 1, y: 0, duration: 0.2 }, 0.74)
          .to('.signal-center', { scale: 0.72, rotation: 220, ease: 'none' }, 0.7)
          .to('.signal-record-one', { xPercent: -105, yPercent: 5, rotation: -28, ease: 'none' }, 0.7)
          .to('.signal-record-two', { xPercent: 85, yPercent: 10, rotation: 24, ease: 'none' }, 0.7)
      } else {
        gsap.set(steps, { clearProps: 'all' })
      }

      gsap.to('.receipt-track', {
        xPercent: -8,
        ease: 'none',
        scrollTrigger: { trigger: '.receipt-section', start: 'top bottom', end: 'bottom top', scrub: 0.8 },
      })

      const pointerSurface = document.querySelector<HTMLElement>('.hero2-visual')
      if (pointerSurface && window.matchMedia('(pointer: fine)').matches) {
        const xTo = gsap.quickTo('.mix-deck', 'x', { duration: 0.65, ease: 'power3.out' })
        const yTo = gsap.quickTo('.mix-deck', 'y', { duration: 0.65, ease: 'power3.out' })
        const onPointerMove = (event: PointerEvent) => {
          const bounds = pointerSurface.getBoundingClientRect()
          xTo(((event.clientX - bounds.left) / bounds.width - 0.5) * 24)
          yTo(((event.clientY - bounds.top) / bounds.height - 0.5) * 18)
        }
        const onPointerLeave = () => { xTo(0); yTo(0) }
        pointerSurface.addEventListener('pointermove', onPointerMove)
        pointerSurface.addEventListener('pointerleave', onPointerLeave)
        return () => {
          pointerSurface.removeEventListener('pointermove', onPointerMove)
          pointerSurface.removeEventListener('pointerleave', onPointerLeave)
        }
      }

      return undefined
    })

    mm.add('(prefers-reduced-motion: reduce)', () => {
      gsap.set('.hero2-line > span, .hero2-body, .hero2-actions, .hero2-sources, .mix-card, [data-reveal], [data-stagger] > *', {
        clearProps: 'all',
        autoAlpha: 1,
      })
    })

    const refresh = () => ScrollTrigger.refresh()
    document.fonts.ready.then(refresh)
    window.addEventListener('load', refresh, { once: true })

    return () => {
      window.removeEventListener('load', refresh)
      mm.revert()
    }
  }, { scope })
}
