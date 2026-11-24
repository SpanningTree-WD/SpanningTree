import type { Transition } from '../engine/model'
import { effectStyle } from './animator'

export interface RunningTransition {
  finished: Promise<void>
  /** jumps to the end */
  finish: () => void
}

type Kf = Keyframe[]

const DIRS: Record<string, [number, number]> = {
  l: [-1, 0],
  r: [1, 0],
  u: [0, -1],
  d: [0, 1],
  lu: [-1, -1],
  ru: [1, -1],
  ld: [-1, 1],
  rd: [1, 1],
}

/**
 * Plays a slide transition between two stacked slide elements.
 * `from` may be null for the first slide. Backward navigation is instant,
 * like PowerPoint's slide show.
 */
export function runTransition(
  t: Transition | undefined,
  from: HTMLElement | null,
  to: HTMLElement,
  options: { backwards?: boolean; reduceMotion?: boolean } = {}
): RunningTransition {
  const anims: Animation[] = []
  const done = () => {
    for (const a of anims) {
      try {
        a.finish()
      } catch {
        a.cancel()
      }
    }
  }
  if (!from || !t || options.backwards || t.type === 'cut' || t.dur <= 0) {
    return { finished: Promise.resolve(), finish: () => undefined }
  }
  const dur = options.reduceMotion ? Math.min(t.dur, 200) : t.dur
  const type = options.reduceMotion ? 'fade' : t.type
  const add = (el: HTMLElement, kf: Kf, extra: KeyframeAnimationOptions = {}) => {
    const a = el.animate(kf, { duration: dur, easing: 'ease-in-out', fill: 'both', ...extra })
    anims.push(a)
    return a
  }
  const dir = t.dir ?? 'l'
  const [dx, dy] = DIRS[dir] ?? [-1, 0]
  const off = (x: number, y: number) => `translate(${x * 100}%, ${y * 100}%)`
  to.style.zIndex = '2'
  from.style.zIndex = '1'

  const mask = (filter: string) =>
    add(
      to,
      Array.from({ length: 11 }, (_, i) => {
        const s = effectStyle(filter, i / 10)
        return { clipPath: s.clip ?? 'none', maskImage: s.mask ?? 'none', WebkitMaskImage: s.mask ?? 'none', opacity: s.opacity ?? 1, offset: i / 10 } as Keyframe
      }),
      { easing: 'linear' }
    )

  switch (type) {
    case 'fade':
      if (t.thruBlack) {
        add(from, [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }])
        add(to, [{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }])
      } else add(to, [{ opacity: 0 }, { opacity: 1 }])
      break
    case 'dissolve':
    case 'reveal':
    case 'glitter':
    case 'shred':
    case 'fracture':
    case 'crush':
    case 'wind':
    case 'prestige':
      add(to, [{ opacity: 0 }, { opacity: 1 }])
      if (type !== 'dissolve') add(from, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }])
      break
    case 'push':
      // dir is the direction of motion: incoming enters from the opposite side
      add(to, [{ transform: off(-dx, -dy) }, { transform: 'none' }])
      add(from, [{ transform: 'none' }, { transform: off(dx, dy) }])
      break
    case 'cover':
      add(to, [{ transform: off(-dx, -dy) }, { transform: 'none' }])
      break
    case 'pull':
    case 'uncover':
      to.style.zIndex = '1'
      from.style.zIndex = '2'
      add(from, [{ transform: 'none' }, { transform: off(dx, dy) }])
      break
    case 'wipe': {
      const m = { l: 'left', r: 'right', u: 'up', d: 'down' }[dir] ?? 'left'
      // a wipe toward the left reveals from the right edge
      mask(`wipe(${{ left: 'left', right: 'right', up: 'up', down: 'down' }[m]})`)
      break
    }
    case 'split': {
      const orient = t.variant?.split('-')[0] ?? 'horz'
      const io = t.variant?.split('-')[1] ?? t.dir ?? 'out'
      if (io === 'in') {
        // closes from the edges toward the center: outgoing shrinks away
        to.style.zIndex = '1'
        from.style.zIndex = '2'
        add(from, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: orient === 'vert' ? 'inset(0 50%)' : 'inset(50% 0)' }])
      } else add(to, [{ clipPath: orient === 'vert' ? 'inset(0 50%)' : 'inset(50% 0)' }, { clipPath: 'inset(0 0 0 0)' }])
      break
    }
    case 'randomBar':
    case 'blinds':
    case 'comb':
      mask(`blinds(${dir === 'vert' ? 'vertical' : 'horizontal'})`)
      break
    case 'checker':
      mask('checkerboard(across)')
      break
    case 'strips':
      mask(`strips(${{ lu: 'upLeft', ru: 'upRight', ld: 'downLeft', rd: 'downRight' }[dir] ?? 'downRight'})`)
      break
    case 'circle':
    case 'ripple':
      mask('circle(out)')
      break
    case 'diamond':
      mask('diamond(out)')
      break
    case 'plus':
      mask('plus(out)')
      break
    case 'wedge':
      mask('wedge')
      break
    case 'wheel':
    case 'wheelReverse':
      mask(`wheel(${Number((t.dir ?? '').replace('spokes', '')) || 4})`)
      break
    case 'zoom':
    case 'warp':
    case 'vortex':
    case 'honeycomb':
      if (dir === 'out') {
        to.style.zIndex = '1'
        from.style.zIndex = '2'
        add(from, [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.3)', opacity: 0 }])
      } else add(to, [{ transform: 'scale(0.3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }])
      break
    case 'newsflash':
      add(to, [{ transform: 'scale(0) rotate(-720deg)' }, { transform: 'scale(1) rotate(0)' }])
      break
    case 'flash':
      add(from, [{ filter: 'brightness(1)' }, { filter: 'brightness(4)', offset: 0.45 }, { filter: 'brightness(4)', opacity: 0 }])
      add(to, [{ filter: 'brightness(4)', opacity: 0 }, { filter: 'brightness(4)', opacity: 0, offset: 0.45 }, { filter: 'brightness(1)', opacity: 1 }])
      break
    case 'cube':
    case 'box':
    case 'rotate':
    case 'prism':
    case 'orbit': {
      const sign = dir === 'r' || dir === 'd' ? 1 : -1
      const axis = dir === 'u' || dir === 'd' ? 'X' : 'Y'
      const persp = 'perspective(1600px)'
      add(from, [{ transform: `${persp} rotate${axis}(0)`, transformOrigin: sign > 0 ? '100% 50%' : '0% 50%' }, { transform: `${persp} rotate${axis}(${-90 * sign}deg)`, opacity: 0.3 }])
      add(to, [{ transform: `${persp} rotate${axis}(${90 * sign}deg)`, transformOrigin: sign > 0 ? '0% 50%' : '100% 50%', opacity: 0.3 }, { transform: `${persp} rotate${axis}(0)`, opacity: 1 }])
      break
    }
    case 'flip':
    case 'switch':
    case 'gallery':
    case 'conveyor':
    case 'pan':
    case 'ferris':
    case 'flythrough':
    case 'airplane':
    case 'origami':
    case 'peelOff':
    case 'pageCurlDouble':
    case 'pageCurlSingle':
    case 'curtains': {
      const sign = dir === 'r' ? 1 : -1
      add(from, [{ transform: 'perspective(1600px) rotateY(0) scale(1)', opacity: 1 }, { transform: `perspective(1600px) rotateY(${70 * sign}deg) scale(0.85)`, opacity: 0, offset: 0.55 }, { opacity: 0 }])
      add(to, [{ transform: `perspective(1600px) rotateY(${-70 * sign}deg) scale(0.85)`, opacity: 0 }, { opacity: 0, offset: 0.45 }, { transform: 'perspective(1600px) rotateY(0) scale(1)', opacity: 1 }])
      break
    }
    case 'doors':
    case 'window': {
      to.style.zIndex = '1'
      from.style.zIndex = '2'
      add(from, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: dir === 'vert' ? 'inset(50% 0)' : 'inset(0 50%)' }])
      add(to, [{ transform: 'scale(0.85)', opacity: 0.6 }, { transform: 'scale(1)', opacity: 1 }])
      break
    }
    case 'morph':
      morph(from, to, dur, anims)
      break
    default:
      add(to, [{ opacity: 0 }, { opacity: 1 }])
  }

  const finished = Promise.all(anims.map((a) => a.finished.catch(() => undefined))).then(() => {
    for (const a of anims) a.cancel()
    to.style.zIndex = ''
    from.style.zIndex = ''
  })
  return { finished, finish: done }
}

/**
 * Morph: objects with the same name (or "!!name") on both slides glide from
 * their old position, size and rotation to the new one. Everything else
 * cross-fades.
 */
function morph(from: HTMLElement, to: HTMLElement, dur: number, anims: Animation[]) {
  const key = (el: HTMLElement) => {
    const n = el.dataset.name ?? ''
    return n.startsWith('!!') ? n : n || undefined
  }
  const outgoing = new Map<string, HTMLElement>()
  for (const el of from.querySelectorAll<HTMLElement>(':scope > .pp-el')) {
    const k = key(el)
    if (k && !outgoing.has(k)) outgoing.set(k, el)
  }
  const matched = new Set<HTMLElement>()
  const scaleOf = from.getBoundingClientRect().width / (from.offsetWidth || 1)
  for (const el of to.querySelectorAll<HTMLElement>(':scope > .pp-el')) {
    const k = key(el)
    const src = k ? outgoing.get(k) : undefined
    if (!src || matched.has(src)) {
      anims.push(el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: dur, fill: 'both' }))
      continue
    }
    matched.add(src)
    const a = src.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    const dxp = (a.left + a.width / 2 - (b.left + b.width / 2)) / scaleOf
    const dyp = (a.top + a.height / 2 - (b.top + b.height / 2)) / scaleOf
    const sx = b.width ? a.width / b.width : 1
    const sy = b.height ? a.height / b.height : 1
    const base = el.style.transform || ''
    anims.push(
      el.animate(
        [
          { transform: `translate(${dxp}px, ${dyp}px) scale(${sx}, ${sy}) ${base}` },
          { transform: base || 'none' },
        ],
        { duration: dur, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }
      )
    )
    src.style.visibility = 'hidden'
  }
  // unmatched outgoing objects fade out over the incoming slide's background
  from.style.zIndex = '3'
  to.style.zIndex = '2'
  const bg = from.querySelector<HTMLElement>(':scope > .pp-bg')
  if (bg) anims.push(bg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur * 0.6, fill: 'both' }))
  for (const el of from.querySelectorAll<HTMLElement>(':scope > .pp-el')) {
    if (matched.has(el)) continue
    anims.push(el.animate([{ opacity: 1 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], { duration: dur, fill: 'both' }))
  }
}
