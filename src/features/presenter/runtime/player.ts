import type { ParsedDeck } from '../engine/deck'
import type { Action, DeckModel, SlideModel } from '../engine/model'
import { ensureSlideFonts } from '../render/fonts'
import type { MediaStore } from '../render/media'
import { renderSlide, type RenderedSlide } from '../render/slide'
import { fitText } from '../render/text'
import { SlideAnimator } from './animator'
import { runTransition, type RunningTransition } from './transitions'

export interface PlayerState {
  /** deck position of the current slide (0-based) */
  index: number
  /** slide number shown to the viewer */
  number: number
  /** first and last slide numbers (decks may start at 0 or another number) */
  first: number
  total: number
  step: number
  steps: number
  ended: boolean
  canPrev: boolean
  canNext: boolean
  loading: boolean
}

/** A tap on a tagged object. */
export interface TaggedHit {
  /** slide number as shown in the deck */
  slide: number
  shapeId: string
  name: string
  /** action number attached to the object (0 = shake the link) */
  action: number
  /** the tapped object's element inside the rendered slide */
  element: HTMLElement
}

export interface PlayerOptions {
  media: MediaStore
  reduceMotion?: boolean
  /** action number of a tapped object, or undefined when it is not tagged */
  taggedAction?: (slideNumber: number, shapeId: string, shapeName: string) => number | undefined
  /** called when a tagged object is tapped; the slide does not advance */
  onTagged?: (hit: TaggedHit) => void
  /** opens a URL from a hyperlink inside a slide */
  onOpenUrl?: (url: string) => void
  onState?: (s: PlayerState) => void
  /** the show reached its end (after the last slide) */
  onEnd?: () => void
}

interface Shown {
  slide: SlideModel
  rendered: RenderedSlide
  animator: SlideAnimator
}

export class Player {
  readonly deck: DeckModel
  private shown?: Shown
  private leaving: Shown[] = []
  private transition?: RunningTransition
  private ended = false
  private loading = false
  private history: number[] = []
  private timer?: ReturnType<typeof setTimeout>
  private navToken = 0
  private blankEl: HTMLElement

  constructor(
    private stage: HTMLElement,
    parsed: ParsedDeck,
    private opts: PlayerOptions
  ) {
    this.deck = parsed.deck
    stage.style.position = 'relative'
    stage.style.width = `${this.deck.width}px`
    stage.style.height = `${this.deck.height}px`
    this.blankEl = document.createElement('div')
    Object.assign(this.blankEl.style, { position: 'absolute', inset: '0', zIndex: '50', display: 'none' })
    stage.appendChild(this.blankEl)
  }

  get state(): PlayerState {
    const s = this.shown
    const index = s?.slide.index ?? 0
    return {
      index,
      number: s?.slide.number ?? 1,
      first: this.deck.slides[0]?.number ?? 1,
      total: this.deck.slides[this.deck.slides.length - 1]?.number ?? this.deck.slides.length,
      step: s?.animator.position ?? 0,
      steps: s?.animator.stepCount ?? 0,
      ended: this.ended,
      canPrev: this.ended || !!s && (s.animator.position > 0 || this.prevIndex(index) !== undefined),
      canNext: !this.ended,
      loading: this.loading,
    }
  }

  private emit() {
    this.opts.onState?.(this.state)
  }

  /** Index of the next slide that is shown in the slide show. */
  private nextIndex(from: number): number | undefined {
    for (let i = from + 1; i < this.deck.slides.length; i++) if (!this.deck.slides[i].hidden) return i
    return undefined
  }

  private prevIndex(from: number): number | undefined {
    for (let i = from - 1; i >= 0; i--) if (!this.deck.slides[i].hidden) return i
    return undefined
  }

  /** Starts the show, optionally at a slide (deck index) and animation step, e.g. to resume. */
  async start(index?: number, step = 0) {
    const valid = index !== undefined && index >= 0 && index < this.deck.slides.length
    const first = valid ? index : this.deck.slides[0]?.hidden ? this.nextIndex(0) ?? 0 : 0
    await this.show(first, valid ? Math.max(0, step) : 0, false)
  }

  /** Advance: next animation step, next slide, or the end of the show. */
  async next() {
    if (this.ended) return
    const s = this.shown
    if (!s) return
    if (this.transition) {
      this.transition.finish()
      return
    }
    if (s.animator.isAnimating) {
      s.animator.finish()
      return
    }
    if (s.animator.position < s.animator.stepCount) {
      await s.animator.playNext()
      this.emit()
      void this.runAutoSteps(s)
      return
    }
    const n = this.nextIndex(s.slide.index)
    if (n === undefined) {
      if (this.deck.show.loop) return this.show(this.nextIndex(-1) ?? 0, 0, false)
      this.end()
      return
    }
    await this.show(n, 0, false)
  }

  async prev() {
    if (this.ended) {
      this.ended = false
      this.emit()
      return
    }
    const s = this.shown
    if (!s) return
    this.transition?.finish()
    if (s.animator.position > 0) {
      s.animator.showStep(s.animator.position - 1)
      this.emit()
      return
    }
    const p = this.prevIndex(s.slide.index)
    if (p === undefined) return
    // like PowerPoint, the previous slide comes back fully built
    await this.show(p, Infinity, true)
  }

  /** Jumps to a slide by its number (hidden slides can be reached this way). */
  async goToNumber(n: number) {
    const i = this.deck.slides.findIndex((s) => s.number === n)
    if (i < 0) return
    await this.show(i, 0, i < (this.shown?.slide.index ?? 0))
  }

  async goToIndex(i: number, backwards = false) {
    if (i < 0 || i >= this.deck.slides.length) return
    await this.show(i, 0, backwards)
  }

  restart() {
    this.ended = false
    return this.show(this.nextIndex(-1) ?? 0, 0, true)
  }

  setBlank(color: 'black' | 'white' | null) {
    this.blankEl.style.display = color ? 'block' : 'none'
    if (color) this.blankEl.style.background = color === 'black' ? '#000' : '#fff'
  }

  get blank() {
    return this.blankEl.style.display !== 'none'
  }

  private end() {
    this.clearTimer()
    this.ended = true
    this.emit()
    this.opts.onEnd?.()
  }

  /**
   * Routes a tap on the stage. Returns what happened so the UI can react:
   * 'action' (link/jump), 'tagged', 'trigger', 'media', 'advance' or 'none'.
   */
  tap(target: EventTarget | null): 'action' | 'tagged' | 'trigger' | 'media' | 'advance' | 'none' {
    if (this.blank) {
      this.setBlank(null)
      return 'none'
    }
    const s = this.shown
    if (!s || !(target instanceof Element)) return 'none'
    if (!s.rendered.root.contains(target)) {
      return this.clickAdvance()
    }
    const actionEl = target.closest<HTMLElement>('[data-action]')
    if (actionEl && s.rendered.root.contains(actionEl)) {
      const action = s.rendered.actions[Number(actionEl.dataset.action)]
      if (action && action.kind !== 'none') {
        void this.runAction(action, actionEl)
        return 'action'
      }
    }
    // walk up through groups: the innermost tagged object wins
    let el: HTMLElement | null = target.closest<HTMLElement>('.pp-el')
    while (el && s.rendered.root.contains(el)) {
      const id = el.dataset.shapeId ?? ''
      const name = el.dataset.name ?? ''
      const action = this.opts.taggedAction?.(s.slide.number, id, name)
      if (action !== undefined) {
        this.opts.onTagged?.({ slide: s.slide.number, shapeId: id, name, action, element: el })
        return 'tagged'
      }
      if (s.animator.hasTrigger(id)) {
        s.animator.playTrigger(id)
        return 'trigger'
      }
      const m = s.rendered.media.get(id)
      if (m) {
        if (m.paused) void m.play().catch(() => undefined)
        else m.pause()
        return 'media'
      }
      el = el.parentElement?.closest<HTMLElement>('.pp-el') ?? null
    }
    return this.clickAdvance()
  }

  private clickAdvance(): 'advance' | 'none' {
    const s = this.shown
    if (!s || this.deck.show.kiosk || (!s.slide.advanceOnClick && s.animator.position >= s.animator.stepCount)) return 'none'
    void this.next()
    return 'advance'
  }

  private async runAction(a: Action, el: HTMLElement) {
    const s = this.shown
    if (!s) return
    switch (a.kind) {
      case 'url':
        this.opts.onOpenUrl?.(a.url)
        break
      case 'slide':
        await this.show(a.index, 0, a.index < s.slide.index)
        break
      case 'jump': {
        const cur = s.slide.index
        if (a.to === 'next') await this.next()
        else if (a.to === 'prev') await this.prev()
        else if (a.to === 'first') await this.show(this.nextIndex(-1) ?? 0, 0, true)
        else if (a.to === 'last') {
          let last = this.deck.slides.length - 1
          while (last > 0 && this.deck.slides[last].hidden) last--
          await this.show(last, 0, last < cur)
        } else if (a.to === 'end') this.end()
        else if (a.to === 'lastViewed') {
          const back = this.history[this.history.length - 2]
          if (back !== undefined) await this.show(back, 0, true)
        }
        break
      }
      case 'media': {
        const wrapper = el.closest<HTMLElement>('.pp-el')
        const m = wrapper && s.rendered.media.get(wrapper.dataset.shapeId ?? '')
        if (m) {
          if (m.paused) void m.play().catch(() => undefined)
          else m.pause()
        }
        break
      }
      default:
        break
    }
  }

  private async show(index: number, step: number, backwards: boolean) {
    const slide = this.deck.slides[index]
    if (!slide) return
    const token = ++this.navToken
    this.clearTimer()
    this.ended = false
    this.transition?.finish()
    this.shown?.animator.finish()
    this.loading = true
    this.emit()
    await ensureSlideFonts(slide)
    if (token !== this.navToken) return
    const rendered = renderSlide(slide, this.deck, this.opts.media)
    Object.assign(rendered.root.style, { position: 'absolute', left: '0', top: '0' })
    this.stage.insertBefore(rendered.root, this.blankEl)
    fitText(rendered.root)
    const animator = new SlideAnimator(slide, rendered, {
      slideWidth: this.deck.width,
      slideHeight: this.deck.height,
      reduceMotion: this.opts.reduceMotion,
    })
    animator.showStep(Number.isFinite(step) ? step : animator.stepCount)
    const previous = this.shown
    this.shown = { slide, rendered, animator }
    this.history.push(index)
    if (this.history.length > 50) this.history.shift()
    this.loading = false
    this.emit()

    if (previous) {
      previous.animator.dispose()
      this.leaving.push(previous)
      const tr = runTransition(slide.transition, previous.rendered.root, rendered.root, { backwards, reduceMotion: this.opts.reduceMotion })
      this.transition = tr
      await tr.finished
      if (this.transition === tr) this.transition = undefined
      for (const l of this.leaving.splice(0)) {
        l.rendered.dispose()
        l.rendered.root.remove()
      }
    }
    if (token !== this.navToken) return
    void this.prefetch(index)
    if (!backwards) void this.runAutoSteps(this.shown)
    this.armTimer()
  }

  /** Plays steps marked "With/After Previous" that start without a click. */
  private async runAutoSteps(s: Shown) {
    while (this.shown === s) {
      const auto = s.animator.nextIsAuto()
      if (!auto) break
      if (auto.delay > 0) await new Promise((r) => setTimeout(r, auto.delay))
      if (this.shown !== s || s.animator.isAnimating) break
      await s.animator.playNext()
      this.emit()
    }
  }

  private armTimer() {
    const s = this.shown
    if (!s || !this.deck.show.useTimings || s.slide.advanceAfterMs === undefined) return
    const wait = Math.max(0, s.slide.advanceAfterMs)
    this.timer = setTimeout(async () => {
      if (this.shown !== s) return
      if (s.animator.position < s.animator.stepCount) {
        await s.animator.playNext()
        this.emit()
        this.armTimer()
      } else void this.next()
    }, wait)
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer)
    this.timer = undefined
  }

  private async prefetch(index: number) {
    const n = this.nextIndex(index)
    if (n !== undefined) await ensureSlideFonts(this.deck.slides[n], 8000)
  }

  dispose() {
    this.navToken++
    this.clearTimer()
    this.transition?.finish()
    this.shown?.animator.dispose()
    this.shown?.rendered.dispose()
    for (const l of this.leaving) l.rendered.dispose()
    this.stage.replaceChildren()
  }
}
