import { lazy, Suspense, useCallback, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { usePageMetadata } from '../shared/usePageMetadata'
import { safeHref, type PresenterConfig } from './config'
import { withIntroSlide } from './introSlide'
import { isTagActive, livePresentation } from './livePresentation'
import { pageActions } from './pageActions'
import { SlidePresenter } from './ui/SlidePresenter'
import './ui/SlidePresenter.css'

// object picker for configuring the page; only in local development
const PresenterSettings = import.meta.env.DEV ? lazy(() => import('./ui/PresenterSettings')) : undefined

/** /live-presentation — the 2026 창의적 체험활동 종합보고회 slide show. */
export function LivePresentationPage() {
  const navigate = useNavigate()
  const entry = useLocation()
  const [params] = useSearchParams()
  usePageMetadata({ title: livePresentation.title, noindex: true })

  const onBack = useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  }, [navigate])

  const onOpenLink = useCallback(
    (href: string) => {
      const safe = safeHref(href)
      if (!safe) return
      // a link to this site stays inside the app (no full reload); anything else is a normal visit
      const url = new URL(safe, window.location.href)
      if (url.origin === window.location.origin) navigate(url.pathname + url.search + url.hash)
      else window.location.assign(url.href)
    },
    [navigate]
  )

  if (PresenterSettings && params.has('pick')) return <Picker Settings={PresenterSettings} />

  return (
    <SlidePresenter
      source={livePresentation.deck}
      config={livePresentation.config}
      title={livePresentation.title}
      onBack={onBack}
      onOpenLink={onOpenLink}
      tapActions={pageActions['live-presentation']}
      isTagActive={isTagActive}
      // Back to this history entry resumes at the same slide and step
      resumeKey={`${entry.pathname}#${entry.key}`}
      // slide 0: a how-to slide built in code, in front of the deck
      prepareDeck={withIntroSlide}
    />
  )
}

function Picker({ Settings }: { Settings: NonNullable<typeof PresenterSettings> }) {
  const [value, setValue] = useState<PresenterConfig>(livePresentation.config)
  return (
    <main style={{ maxWidth: 760, margin: '24px auto', padding: '0 16px' }}>
      <h1 style={{ fontSize: 22 }}>/live-presentation · object picker (local only)</h1>
      <p>Click objects to tag them and set their numbers, then copy the JSON below into <code>src/features/presenter/livePresentation.ts</code>.</p>
      <Suspense fallback={<p>Loading…</p>}>
        <Settings source={livePresentation.deck} value={value} onChange={setValue} />
      </Suspense>
      <pre style={{ whiteSpace: 'pre-wrap', userSelect: 'all', background: '#fff', padding: 12, border: '1px solid #d7ddd6' }}>
        {JSON.stringify(value.nudgeTargets ?? [], null, 2)}
      </pre>
    </main>
  )
}
