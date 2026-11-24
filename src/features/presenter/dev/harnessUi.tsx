import { useState } from 'react'
import { createRoot } from 'react-dom/client'

import type { NudgeTarget, PresenterConfig } from '../config'
import PresenterSettings from '../ui/PresenterSettings'
import { SlidePresenter } from '../ui/SlidePresenter'

/** Admin settings panel on a sample deck (dev harness, mode=settings). */
export function mountSettings(root: HTMLElement, deckUrl: string) {
  function Demo() {
    const [value, setValue] = useState<PresenterConfig>({})
    return (
      <div style={{ maxWidth: 720, margin: '16px auto', padding: 16, background: '#fbfaf6', color: '#171b18', font: '15px system-ui' }}>
        <PresenterSettings source={deckUrl} value={value} onChange={setValue} />
        <pre id="settings-value" style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(value)}</pre>
      </div>
    )
  }
  createRoot(root).render(<Demo />)
}

/** Mounts the real presenter UI on a sample deck (dev harness, mode=ui). */
export function mountUi(root: HTMLElement, deckUrl: string, params: URLSearchParams) {
  // nudge=3:12,5:4:2 → slide 3 shape 12 (action 0), slide 5 shape 4 with action number 2
  const nudgeTargets: NudgeTarget[] = (params.get('nudge') ?? '')
    .split(',')
    .filter(Boolean)
    .map((entry) => {
      const [slide, shapeId, action] = entry.split(':')
      return { slide: Number(slide), shapeId, ...(action ? { action: Number(action) } : {}) }
    })
  createRoot(root).render(
    <SlidePresenter
      source={deckUrl}
      title="Sample deck"
      config={{
        link: { text: params.get('linkText') ?? 'spanningtree-math.web.app/mst', href: '/mathematics/sample' },
        nudgeTargets,
      }}
      // a sample custom action under number 4: jump to slide 3, then shake the link
      tapActions={{ 4: (_tap, c) => { c.goToSlide(3); c.shakeLink() } }}
      onBack={() => alert('back')}
      onOpenLink={(href) => alert(`open ${href}`)}
    />
  )
}
