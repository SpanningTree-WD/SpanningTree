import { useEffect, useMemo, useRef, useState } from 'react'

import { useT } from '../../../i18n/LanguageProvider'
import { FIRST_CUSTOM_ACTION, MAX_ACTION, nameTagAction, safeHref, sanitizePresenterConfig, type NudgeTarget, type PresenterConfig } from '../config'
import { parseDeck, type ParsedDeck } from '../engine/deck'
import { ensureSlideFonts, registerEmbeddedFonts } from '../render/fonts'
import { MediaStore } from '../render/media'
import { renderSlide, type RenderedSlide } from '../render/slide'
import { fitText } from '../render/text'
import { SlideAnimator } from '../runtime/animator'
import { builtInTapActions } from '../taggedTap'
import './PresenterSettings.css'

export interface PresenterSettingsProps {
  /** URL of the uploaded .pptx (same site) */
  source: string
  value?: PresenterConfig
  onChange: (value: PresenterConfig) => void
}

/**
 * Editor for a deck's presenter settings: the link (shown text and real
 * address) and the objects that make the link wiggle, picked by clicking
 * them on the rendered slides.
 */
export default function PresenterSettings({ source, value, onChange }: PresenterSettingsProps) {
  const t = useT()
  const config = useMemo(() => sanitizePresenterConfig(value), [value])
  const [text, setText] = useState(config.link?.text ?? '')
  const [href, setHref] = useState(config.link?.href ?? '')
  const hrefValid = !href.trim() || !!safeHref(href)

  const commitLink = (nextText: string, nextHref: string) => {
    const safe = safeHref(nextHref)
    const { link: _old, ...rest } = config
    void _old
    onChange(sanitizePresenterConfig(safe ? { ...rest, link: { text: nextText.trim() || safe, href: safe } } : rest))
  }

  const setTargets = (nudgeTargets: NudgeTarget[]) => onChange(sanitizePresenterConfig({ ...config, nudgeTargets }))

  return (
    <div className="presenter-settings">
      <div className="reference-fields">
        <label className="admin-field">
          <span>{t('링크에 보이는 글자')}</span>
          <input value={text} maxLength={200} placeholder="spanningtree-math.web.app/…" onChange={(e) => setText(e.target.value)} onBlur={() => commitLink(text, href)} />
        </label>
        <label className="admin-field">
          <span>{t('링크가 여는 주소')}</span>
          <input value={href} maxLength={2000} placeholder="/mathematics/…" aria-invalid={!hrefValid} onChange={(e) => setHref(e.target.value)} onBlur={() => commitLink(text, href)} />
        </label>
      </div>
      {!hrefValid && <p className="field-error">{t('이 사이트의 경로(/로 시작) 또는 https 주소만 사용할 수 있습니다.')}</p>}
      <p className="field-help">{t('링크를 비워 두면 이 글로 돌아가는 링크가 표시됩니다.')}</p>
      <NudgeTargetPicker source={source} targets={config.nudgeTargets ?? []} onChange={setTargets} />
    </div>
  )
}

function NudgeTargetPicker({ source, targets, onChange }: { source: string; targets: NudgeTarget[]; onChange: (t: NudgeTarget[]) => void }) {
  const t = useT()
  const holder = useRef<HTMLDivElement>(null)
  const [deck, setDeck] = useState<{ parsed: ParsedDeck; media: MediaStore }>()
  const [failed, setFailed] = useState(false)
  const [index, setIndex] = useState(0)
  const rendered = useRef<RenderedSlide | undefined>(undefined)

  useEffect(() => {
    let cancelled = false
    let media: MediaStore | undefined
    ;(async () => {
      try {
        const res = await fetch(source)
        if (!res.ok) throw new Error(String(res.status))
        const parsed = parseDeck(new Uint8Array(await res.arrayBuffer()))
        media = new MediaStore(parsed.pkg)
        await registerEmbeddedFonts(parsed.deck, media)
        if (!cancelled) setDeck({ parsed, media })
      } catch {
        if (!cancelled) setFailed(true)
      }
    })()
    return () => {
      cancelled = true
      media?.dispose()
    }
  }, [source])

  const slide = deck?.parsed.deck.slides[index]

  // render the current slide fully built, scaled to the panel width
  useEffect(() => {
    const el = holder.current
    if (!deck || !slide || !el) return
    let cancelled = false
    void ensureSlideFonts(slide).then(() => {
      if (cancelled) return
      rendered.current?.dispose()
      const r = renderSlide(slide, deck.parsed.deck, deck.media)
      rendered.current = r
      const { width, height } = deck.parsed.deck
      const scale = el.clientWidth / width
      r.root.style.transformOrigin = '0 0'
      r.root.style.transform = `scale(${scale})`
      el.style.height = `${height * scale}px`
      el.replaceChildren(r.root)
      fitText(r.root)
      new SlideAnimator(slide, r, { slideWidth: width, slideHeight: height }).showStep(slide.timing.steps.length)
      mark()
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck, slide])

  // outline the picked objects
  const mark = () => {
    const root = rendered.current?.root
    if (!root || !slide) return
    for (const el of root.querySelectorAll<HTMLElement>('.pp-el')) {
      const picked =
        targets.some((x) => x.slide === slide.number && x.shapeId === el.dataset.shapeId) ||
        nameTagAction(el.dataset.name ?? '') !== undefined
      el.classList.toggle('nudge-picked', picked)
    }
  }
  useEffect(mark)

  const onClick = (e: React.MouseEvent) => {
    if (!slide) return
    const el = (e.target as Element).closest<HTMLElement>('.pp-el')
    if (!el || !holder.current?.contains(el)) return
    const shapeId = el.dataset.shapeId ?? ''
    const name = el.dataset.name ?? ''
    const exists = targets.some((x) => x.slide === slide.number && x.shapeId === shapeId)
    onChange(exists ? targets.filter((x) => !(x.slide === slide.number && x.shapeId === shapeId)) : [...targets, { slide: slide.number, shapeId, name }])
  }

  const onMove = (e: React.MouseEvent) => {
    const root = holder.current
    if (!root) return
    const el = (e.target as Element).closest<HTMLElement>('.pp-el')
    for (const h of root.querySelectorAll('.nudge-hover')) if (h !== el) h.classList.remove('nudge-hover')
    el?.classList.add('nudge-hover')
  }

  if (failed) return <p className="field-error">{t('발표 자료를 불러오지 못했습니다')}</p>
  const total = deck?.parsed.deck.slides.length ?? 0
  return (
    <section className="nudge-picker" aria-label={t('누르면 동작하는 개체')}>
      <h4>{t('누르면 동작하는 개체')}</h4>
      <p className="field-help">{t('슬라이드에서 개체를 누르면 선택되거나 해제됩니다. 발표 중 이 개체를 누르면 동작 번호의 동작이 실행됩니다(기본: 링크 흔들기).')}</p>
      <p className="field-help">{t('PowerPoint 선택 창에서 개체 이름에 #nudge를 넣어도 됩니다. #nudge2처럼 번호를 붙이면 그 번호의 동작이 실행됩니다.')}</p>
      <div className="nudge-picker-nav">
        <button type="button" disabled={index <= 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>{t('이전')}</button>
        <span>{deck ? `${slide?.number ?? index + 1} / ${total}` : t('슬라이드 준비 중')}</span>
        <button type="button" disabled={index >= total - 1} onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}>{t('다음')}</button>
      </div>
      <div ref={holder} className="nudge-picker-slide" onClick={onClick} onMouseMove={onMove} onMouseLeave={() => holder.current?.querySelectorAll('.nudge-hover').forEach((h) => h.classList.remove('nudge-hover'))} />
      {targets.length > 0 && (
        <>
          <p className="field-help">{t('동작 번호')}: {actionGuide(t)}</p>
          <ul className="nudge-picker-list">
            {targets.map((x) => (
              <li key={`${x.slide}:${x.shapeId}`}>
                <button type="button" className="link-button" onClick={() => setIndex(Math.max(0, (deck?.parsed.deck.slides.findIndex((s) => s.number === x.slide) ?? 0)))}>
                  {t('슬라이드')} {x.slide} · {x.name || x.shapeId}
                </button>
                <ActionNumber
                  value={x.action ?? 0}
                  onChange={(n) => onChange(targets.map((y) => (y === x ? { ...y, action: n || undefined } : y)))}
                />
                <button type="button" onClick={() => onChange(targets.filter((y) => y !== x))}>{t('해제')}</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

/** "0 링크 흔들기 · 1 링크 열기 · 2 다음 슬라이드 · 3 이전 슬라이드 · 4+ 코드에서 정의" */
function actionGuide(t: (s: string) => string): string {
  const builtIn = Object.keys(builtInTapActions).map((k) => `${k} ${t(builtInTapActions[Number(k)].label)}`)
  return [...builtIn, `${FIRST_CUSTOM_ACTION}+ ${t('코드에서 정의한 동작')}`].join(' · ')
}

/** Action number next to a tagged object, with the built-in action's name. */
function ActionNumber({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const t = useT()
  const [text, setText] = useState(String(value))
  useEffect(() => setText(String(value)), [value])
  const n = Number(text)
  const valid = text.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= MAX_ACTION
  const name = !valid ? '' : n >= FIRST_CUSTOM_ACTION ? t('코드에서 정의한 동작') : t(builtInTapActions[n].label)
  return (
    <label className="nudge-action">
      <span className="visually-hidden">{t('동작 번호')}</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_ACTION}
        step={1}
        value={text}
        aria-invalid={!valid}
        onChange={(e) => {
          setText(e.target.value)
          const next = Number(e.target.value)
          if (e.target.value.trim() !== '' && Number.isInteger(next) && next >= 0 && next <= MAX_ACTION) onChange(next)
        }}
        onBlur={() => !valid && setText(String(value))}
      />
      <small>{name}</small>
    </label>
  )
}
