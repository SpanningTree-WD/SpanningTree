import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'

import { useT } from '../../../i18n/LanguageProvider'
import { linkForSlide, safeHref, sanitizeLink, taggedAction, type PresenterConfig, type PresenterLink } from '../config'
import { parseDeck, PackageError } from '../engine/deck'
import type { DeckModel } from '../engine/model'
import { registerEmbeddedFonts } from '../render/fonts'
import { MediaStore } from '../render/media'
import { Player, type PlayerState } from '../runtime/player'
import { resolveTapAction, type PresenterControls, type TapActions } from '../taggedTap'
import { computeLayout, type Layout } from './layout'
import './SlidePresenter.css'

export interface SlidePresenterProps {
  /** the .pptx file: a same-site URL or its bytes */
  source: string | ArrayBuffer | Uint8Array
  /** link and nudge settings stored with the file */
  config?: PresenterConfig
  /** accessible name for the presentation */
  title?: string
  /** the back arrow: leave the presenter */
  onBack: () => void
  /** opens the link; defaults to a normal page navigation */
  onOpenLink?: (href: string) => void
  /** custom functions for tagged objects, by action number 4+ (see docs/PRESENTER_ACTIONS.md) */
  tapActions?: TapActions
  /**
   * Whether a tag with this action number does anything on this slide. Tags that say no are
   * ignored, so tapping the object just moves on. Defaults to every tag being active.
   */
  isTagActive?: (slide: number, action: number) => boolean
  /**
   * Remembers the slide and animation step under this key (per browser tab), so
   * coming back to the page resumes where the viewer left. Pages pass the history
   * entry's key, which makes Back resume while a fresh visit starts at slide 1.
   */
  resumeKey?: string
  /**
   * Adjusts the parsed deck before it is shown, e.g. to add a slide built in code.
   * Slides keep their numbers; their positions are renumbered automatically.
   */
  prepareDeck?: (deck: DeckModel) => DeckModel
}


type Phase = 'loading' | 'error' | 'ready'

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const ICON = {
  left: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>,
  right: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>,
  link: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>,
}

function readTopInset(): number {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)'
  document.body.appendChild(probe)
  const v = parseFloat(getComputedStyle(probe).paddingTop) || 0
  probe.remove()
  return v
}

function viewport() {
  const vv = typeof visualViewport !== 'undefined' && visualViewport ? visualViewport : undefined
  return { w: Math.round(vv?.width ?? innerWidth), h: Math.round(vv?.height ?? innerHeight) }
}

/**
 * Full-screen, mobile-first PowerPoint slide show.
 * Takes the .pptx and its presenter settings; owns every file the deck needs.
 */
export function SlidePresenter({ source, config, title, onBack, onOpenLink, tapActions, isTagActive, resumeKey, prepareDeck }: SlidePresenterProps) {
  const t = useT()
  const rootRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const linkRef = useRef<HTMLAnchorElement>(null)
  const numRef = useRef<HTMLLabelElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const playerRef = useRef<Player | undefined>(undefined)
  const [phase, setPhase] = useState<Phase>('loading')
  const [errorText, setErrorText] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [deckSize, setDeckSize] = useState({ w: 960, h: 540 })
  const [state, setState] = useState<PlayerState>()
  const [layout, setLayout] = useState<Layout>()
  const [editing, setEditing] = useState(false)
  const [typed, setTypedState] = useState('')
  // the blur that commits a jump can run before React re-renders, so read the digits from a ref
  const typedRef = useRef('')
  const setTyped = (v: string) => {
    typedRef.current = v
    setTypedState(v)
  }
  const configRef = useRef(config)
  configRef.current = config
  // the link currently shown; each slide starts with its own (or none = grayed out)
  const [link, setLinkState] = useState<PresenterLink | null>(() => linkForSlide(config, 1))
  const currentLinkRef = useRef(link)
  currentLinkRef.current = link
  // latest callbacks, read when a tagged object is tapped
  const latest = useRef({ onOpenLink, onBack, tapActions, isTagActive })
  latest.current = { onOpenLink, onBack, tapActions, isTagActive }
  const endNudge = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  // ---------- nudge ----------
  const nudge = useCallback(() => {
    const l = linkRef.current
    if (!l) return
    l.classList.remove('nudge')
    void l.offsetWidth
    l.classList.add('nudge')
    window.setTimeout(() => l.classList.remove('nudge'), 1300)
    try {
      navigator.vibrate?.(25)
    } catch {
      /* vibration is optional */
    }
  }, [])

  // ---------- controls handed to tagged-object handlers ----------
  const goTo = useCallback((href: string | undefined) => {
    const safe = safeHref(href)
    if (!safe) return
    const { onOpenLink: open } = latest.current
    if (open) open(safe)
    else window.location.assign(safe)
  }, [])
  const followLink = useCallback(() => goTo(currentLinkRef.current?.href), [goTo])
  const controlsRef = useRef<PresenterControls>({
    shakeLink: nudge,
    openLink: followLink,
    openUrl: goTo,
    next: () => void playerRef.current?.next(),
    prev: () => void playerRef.current?.prev(),
    goToSlide: (n) => void playerRef.current?.goToNumber(n),
    back: () => latest.current.onBack(),
    setLink: (next) => {
      const safe = sanitizeLink(next)
      if (!safe) return
      // commit right away so the link is visible in the same frame its shake starts
      flushSync(() => setLinkState(safe))
      currentLinkRef.current = safe
      nudge()
    },
    clearLink: () => setLinkState(null),
  })

  // ---------- loading ----------
  useEffect(() => {
    let cancelled = false
    let media: MediaStore | undefined
    let player: Player | undefined
    setPhase('loading')
    setState(undefined)
    ;(async () => {
      try {
        const bytes =
          typeof source === 'string'
            ? new Uint8Array(await fetchDeck(source))
            : source instanceof Uint8Array
              ? source
              : new Uint8Array(source)
        if (cancelled) return
        const parsed = parseDeck(bytes)
        if (prepareDeck) {
          const prepared = prepareDeck(parsed.deck)
          parsed.deck = { ...prepared, slides: prepared.slides.map((slide, index) => ({ ...slide, index })) }
        }
        media = new MediaStore(parsed.pkg)
        await registerEmbeddedFonts(parsed.deck, media)
        if (cancelled || !stageRef.current) return
        setDeckSize({ w: parsed.deck.width, h: parsed.deck.height })
        player = new Player(stageRef.current, parsed, {
          media,
          reduceMotion: reduceMotion(),
          taggedAction: (slide, id, name) => {
            const action = taggedAction(configRef.current, slide, id, name)
            return action !== undefined && (latest.current.isTagActive?.(slide, action) ?? true) ? action : undefined
          },
          // tagged objects run their action number: built-ins 0–3 or the page's functions 4+ (taggedTap.ts)
          onTagged: (hit) => resolveTapAction(hit.action, latest.current.tapActions)(hit, controlsRef.current),
          onOpenUrl: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
          onState: (s) => {
            if (cancelled) return
            setState(s)
            if (!s.loading) savePosition(resumeKey, s.index, s.step)
          },
          onEnd: () => {
            clearTimeout(endNudge.current)
            endNudge.current = setTimeout(() => currentLinkRef.current && nudge(), 450)
          },
        })
        playerRef.current = player
        // a fresh page load starts at the first slide; Back/Forward resumes where the viewer left
        const resume = startsFresh() ? undefined : loadPosition(resumeKey)
        await player.start(resume?.index, resume?.step)
        if (!cancelled) setPhase('ready')
      } catch (err) {
        if (cancelled) return
        setErrorText(err instanceof PackageError ? t('이 파일은 PowerPoint 발표 자료가 아닙니다.') : t('인터넷 연결을 확인한 뒤 다시 시도해 주세요.'))
        setPhase('error')
      }
    })()
    return () => {
      cancelled = true
      clearTimeout(endNudge.current)
      player?.dispose()
      media?.dispose()
      playerRef.current = undefined
    }
    // the deck reloads only when the source changes or the viewer retries
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, attempt])

  // ---------- layout ----------
  useLayoutEffect(() => {
    let top = readTopInset()
    const update = () => {
      const { w, h } = viewport()
      setLayout(computeLayout(w, h, deckSize.w / deckSize.h, top))
    }
    update()
    const onOrientation = () => {
      top = readTopInset()
      update()
    }
    addEventListener('resize', update)
    visualViewport?.addEventListener('resize', update)
    addEventListener('orientationchange', onOrientation)
    return () => {
      removeEventListener('resize', update)
      visualViewport?.removeEventListener('resize', update)
      removeEventListener('orientationchange', onOrientation)
    }
  }, [deckSize])

  // ---------- keep the screen on while presenting ----------
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }
    const request = () => nav.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => undefined)
    void request()
    const onVisible = () => document.visibilityState === 'visible' && void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true })
  }, [])

  // ---------- navigation ----------
  const next = useCallback(() => void playerRef.current?.next(), [])
  const prev = useCallback(() => void playerRef.current?.prev(), [])

  const commitNumber = useCallback(
    (value: string) => {
      const n = parseInt(value, 10)
      const first = state?.first ?? 1
      const total = state?.total ?? 0
      if (value !== '' && n >= first && n <= total && (n !== state?.number || state?.ended)) void playerRef.current?.goToNumber(n)
    },
    [state]
  )

  // keyboard: PowerPoint's slide show shortcuts
  useEffect(() => {
    let digits = ''
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      const p = playerRef.current
      if (!p) {
        if (e.key === 'Escape') onBack()
        return
      }
      if (p.blank && e.key !== 'Shift') {
        p.setBlank(null)
        e.preventDefault()
        return
      }
      if (/^[0-9]$/.test(e.key)) {
        digits = (digits + e.key).slice(-4)
        return
      }
      if (e.key === 'Enter' && digits) {
        void p.goToNumber(parseInt(digits, 10))
        digits = ''
        e.preventDefault()
        return
      }
      digits = ''
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
        case 'PageDown':
        case ' ':
        case 'Enter':
        case 'n':
        case 'N':
          e.preventDefault()
          next()
          break
        case 'ArrowLeft':
        case 'ArrowUp':
        case 'PageUp':
        case 'Backspace':
        case 'p':
        case 'P':
          e.preventDefault()
          prev()
          break
        case 'Home':
          e.preventDefault()
          void p.goToIndex(0, true)
          break
        case 'End':
          e.preventDefault()
          void p.goToIndex(p.deck.slides.length - 1)
          break
        case 'b':
        case 'B':
        case '.':
          p.setBlank('black')
          break
        case 'w':
        case 'W':
        case ',':
          p.setBlank('white')
          break
        case 'Escape':
          onBack()
          break
        default:
          break
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [next, prev, onBack])

  // ---------- taps and swipes on the slide area ----------
  const down = useRef<{ x: number; y: number; target: EventTarget | null; id: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button) return
    down.current = { x: e.clientX, y: e.clientY, target: e.target, id: e.pointerId }
    // keep receiving this finger's events even if it moves off the slide mid-swipe
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* capture is optional */
    }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = down.current
    down.current = null
    const p = playerRef.current
    if (!d || !p || phase !== 'ready' || d.id !== e.pointerId) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) next()
      else prev()
      return
    }
    if (Math.hypot(dx, dy) > 12) return
    if (state?.ended) return
    const inBox = !!boxRef.current && d.target instanceof Node && boxRef.current.contains(d.target)
    // in landscape only the slide itself responds; in portrait the whole area advances
    if (layout?.orient === 'landscape' && !inBox) return
    const result = p.tap(d.target)
    if (inBox && (result === 'advance' || result === 'tagged')) ripple(e)
  }

  const ripple = (e: React.PointerEvent) => {
    const box = boxRef.current
    if (!box || reduceMotion()) return
    const r = box.getBoundingClientRect()
    const dot = document.createElement('span')
    dot.className = 'sp-ripple'
    dot.style.left = `${e.clientX - r.left}px`
    dot.style.top = `${e.clientY - r.top}px`
    box.appendChild(dot)
    window.setTimeout(() => dot.remove(), 500)
  }

  // ---------- slide number entry ----------
  const total = state?.total ?? 0
  const onNumberInput = (raw: string) => {
    const value = raw.replace(/\D/g, '').slice(0, 4)
    setTyped(value)
    if (!value) return
    const n = parseInt(value, 10)
    if (n < (state?.first ?? 1) || n > total) {
      setTyped('')
      const el = numRef.current
      if (el) {
        el.classList.remove('bad')
        void el.offsetWidth
        el.classList.add('bad')
      }
      return
    }
    // jump as soon as no longer number is possible (one digit on a 5-slide deck);
    // 0 is complete at once, since no other slide number starts with it
    if (n === 0 || n * 10 > total) inputRef.current?.blur()
  }
  const onNumberBlur = () => {
    commitNumber(typedRef.current)
    setTyped('')
    setEditing(false)
  }

  // ---------- link ----------
  // every slide starts with its own link (or none); tap actions may switch it later
  const slideNumber = state?.number
  useEffect(() => {
    if (slideNumber !== undefined) setLinkState(linkForSlide(config, slideNumber))
  }, [slideNumber, config])
  const openLink = (e: React.MouseEvent) => {
    e.preventDefault()
    if (link?.href) followLink()
  }

  const busy = phase !== 'ready'
  const current = state?.number ?? 1
  const shownNumber = editing ? typed : busy ? '–' : String(current)
  const placeholder = editing ? String(current) : ''
  const digitWidth = `calc(${Math.max(1, (shownNumber || placeholder || '0').length)}ch + 2px)`
  const L = layout
  const scale = L ? L.box.w / deckSize.w : 0
  const pos = (r?: { x: number; y: number; w: number; h: number }): CSSProperties | undefined =>
    r ? { left: r.x, top: r.y, width: r.w, height: r.h } : undefined

  return (
    <div
      ref={rootRef}
      className="slide-presenter"
      data-orient={L?.orient ?? 'portrait'}
      tabIndex={-1}
      role="application"
      aria-roledescription={t('슬라이드 쇼')}
      aria-label={title}
    >
      <div className="sp-stage" style={pos(L?.stage)} onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (down.current = null)}>
        <div ref={boxRef} className="sp-box" style={L ? { left: L.box.x - (L.stage.x), top: L.box.y - L.stage.y, width: L.box.w, height: L.box.h } : undefined}>
          <div ref={stageRef} className="sp-slides" style={{ transform: `scale(${scale})` }} />
          {phase === 'loading' && (
            <div className="sp-over" role="status">
              <div className="sp-skel" />
              <h2>{t('슬라이드 준비 중')}</h2>
              <div className="sp-load"><i /></div>
            </div>
          )}
          {phase === 'error' && (
            <div className="sp-over" role="alert">
              <h2>{t('발표 자료를 불러오지 못했습니다')}</h2>
              <p>{errorText}</p>
              <button type="button" className="sp-textbtn" onPointerUp={(e) => e.stopPropagation()} onClick={() => setAttempt((a) => a + 1)}>{t('다시 시도')}</button>
            </div>
          )}
          {phase === 'ready' && state?.ended && (
            <div className="sp-over">
              <h2>{t('슬라이드 쇼가 끝났습니다')}</h2>
              <p>{t('오른쪽으로 밀면 이전 슬라이드로 돌아갑니다.')}</p>
              <button type="button" className="sp-textbtn" onPointerUp={(e) => e.stopPropagation()} onClick={() => void playerRef.current?.restart()}>{t('처음부터 다시 보기')}</button>
            </div>
          )}
        </div>
      </div>

      <button type="button" className="sp-icon sp-back" style={pos(L?.back)} aria-label={t('이전 페이지로 돌아가기')} onClick={onBack}>{ICON.left}</button>

      <div className="sp-ctrl" style={pos(L?.ctrl)} role="group" aria-label={t('슬라이드 이동')}>
        <button type="button" className="sp-icon" aria-label={t('이전')} disabled={busy || !state?.canPrev} onClick={prev}>{ICON.left}</button>
        <label ref={numRef} className="sp-num">
          <input
            ref={inputRef}
            id="slide-presenter-number"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="go"
            autoComplete="off"
            aria-label={t('슬라이드 번호로 이동')}
            disabled={busy}
            value={shownNumber}
            placeholder={placeholder}
            style={{ width: digitWidth }}
            onFocus={() => {
              setEditing(true)
              setTyped('')
            }}
            onChange={(e) => onNumberInput(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') inputRef.current?.blur()
              if (e.key === 'Escape') {
                setTyped('')
                inputRef.current?.blur()
              }
            }}
            onBlur={onNumberBlur}
          />
          <span className="sp-of">/ {total || '–'}</span>
        </label>
        <button type="button" className="sp-icon" aria-label={t('다음')} disabled={busy || !state?.canNext} onClick={next}>{ICON.right}</button>
      </div>

      <div className="sp-linkrow" style={pos(L?.link)}>
        <a
          ref={linkRef}
          className={`sp-link${link ? '' : ' is-off'}${link && !link.href ? ' is-placeholder' : ''}`}
          href={link?.href}
          aria-label={link?.text}
          aria-hidden={link ? undefined : true}
          tabIndex={link ? undefined : -1}
          onClick={openLink}
        >
          <span className="sp-link-inner">
            <span className="sp-link-icon">{ICON.link}</span>
            <span className="sp-link-text">{link?.text}</span>
          </span>
        </a>
      </div>
    </div>
  )
}

// ---------- resume position (per tab, per history entry) ----------

const POSITION_PREFIX = 'slide-presenter:'

// Direct visits and the home button all share one history key, so a saved position from an
// earlier visit in the same tab must not decide where a fresh page load starts.
let firstLoadOfPage = true
function startsFresh(): boolean {
  const first = firstLoadOfPage
  firstLoadOfPage = false
  if (!first) return false // later mounts are in-app navigation: Back resumes
  try {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
    return nav?.type !== 'back_forward' // the browser's own Back/Forward may resume
  } catch {
    return true
  }
}

function loadPosition(key: string | undefined): { index: number; step: number } | undefined {
  if (!key) return undefined
  try {
    const raw = JSON.parse(sessionStorage.getItem(POSITION_PREFIX + key) ?? 'null') as { index?: unknown; step?: unknown } | null
    if (raw && Number.isInteger(raw.index) && Number.isInteger(raw.step)) return { index: raw.index as number, step: raw.step as number }
  } catch {
    // storage blocked or damaged: start from the beginning
  }
  return undefined
}

function savePosition(key: string | undefined, index: number, step: number) {
  if (!key) return
  try {
    sessionStorage.setItem(POSITION_PREFIX + key, JSON.stringify({ index, step }))
  } catch {
    // storage blocked or full: resuming is a convenience only
  }
}

async function fetchDeck(url: string): Promise<ArrayBuffer> {
  // decks are served from this site only
  const u = new URL(url, location.href)
  if (u.origin !== location.origin) throw new Error('decks must be served from this site')
  const res = await fetch(u, { credentials: 'same-origin' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.arrayBuffer()
}
