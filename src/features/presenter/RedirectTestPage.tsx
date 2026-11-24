import { useSearchParams } from 'react-router-dom'

import { usePageMetadata } from '../shared/usePageMetadata'

/**
 * /redirect-test?title=… — hidden page (not linked, noindex) that placeholder
 * links in the slide presenter open. It only shows the title it was given.
 */
export function RedirectTestPage() {
  const [params] = useSearchParams()
  const title = params.get('title')?.trim() || '(no title)'
  usePageMetadata({ title, noindex: true })
  return (
    <section className="page-container page-heading placeholder-page">
      <p className="eyebrow">Redirect test</p>
      <h1>{title}</h1>
    </section>
  )
}
