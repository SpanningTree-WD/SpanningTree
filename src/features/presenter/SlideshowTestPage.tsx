import { lazy, Suspense, useCallback, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { usePageMetadata } from '../shared/usePageMetadata'
import { safeHref, type PresenterConfig } from './config'
import { pageActions } from './pageActions'
import { withIntroSlide } from './slideshowIntro'
import { slideshowTest } from './slideshowTest'
import { SlidePresenter } from './ui/SlidePresenter'
import './ui/SlidePresenter.css'

// object picker for configuring the page; only in local development
const PresenterSettings = import.meta.env.DEV ? lazy(() => import('./ui/PresenterSettings')) : undefined

/** /slideshow-test — hidden page for trying the presenter on a real deck. */
export function SlideshowTestPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  usePageMetadata({ title: slideshowTest.title, noindex: true })

  const onBack = useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate('/', { replace: true })
  }, [navigate])

  const onOpenLink = useCallback(
    (href: string) => {
      const safe = safeHref(href)
      if (!safe) return
      if (safe.startsWith('/')) navigate(safe)
      else window.location.assign(safe)
    },
    [navigate]
  )

  if (PresenterSettings && params.has('pick')) return <Picker Settings={PresenterSettings} />

  return (
    <SlidePresenter
      source={slideshowTest.deck}
      config={slideshowTest.config}
      title={slideshowTest.title}
      onBack={onBack}
      onOpenLink={onOpenLink}
      tapActions={pageActions['slideshow-test']}
      // Back to this history entry resumes at the same slide and step
      resumeKey={`${location.pathname}#${location.key}`}
      // slide 0: a how-to slide built in code, in front of the deck
      prepareDeck={withIntroSlide}
    />
  )
}

function Picker({ Settings }: { Settings: NonNullable<typeof PresenterSettings> }) {
  const [value, setValue] = useState<PresenterConfig>(slideshowTest.config)
  return (
    <main style={{ maxWidth: 760, margin: '24px auto', padding: '0 16px' }}>
      <h1 style={{ fontSize: 22 }}>/slideshow-test · object picker (local only)</h1>
      <p>Click objects to tag them and set their numbers, then copy the JSON below into <code>src/features/presenter/slideshowTest.ts</code>.</p>
      <Suspense fallback={<p>Loading…</p>}>
        <Settings source={slideshowTest.deck} value={value} onChange={setValue} />
      </Suspense>
      <pre style={{ whiteSpace: 'pre-wrap', userSelect: 'all', background: '#fff', padding: 12, border: '1px solid #d7ddd6' }}>
        {JSON.stringify(value.nudgeTargets ?? [], null, 2)}
      </pre>
    </main>
  )
}
