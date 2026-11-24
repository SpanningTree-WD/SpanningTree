import { useCallback, useMemo } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

import { useT } from '../../i18n/LanguageProvider'
import { isSlideDeck, withLegacyAssets } from '../../models/authoring'
import { activityRepository, mathematicsRepository, publicationRepository } from '../../repositories/publicRepositories'
import { isUploadUrl } from '../../services/uploads/uploadTypes'
import { useRepository } from '../shared/useRepository'
import { usePageMetadata } from '../shared/usePageMetadata'
import { safeHref, sanitizePresenterConfig, type PresenterConfig } from './config'
import { actionsFor } from './pageActions'
import { SlidePresenter } from './ui/SlidePresenter'
import './ui/SlidePresenter.css'

const repositories = {
  activities: activityRepository,
  mathematics: mathematicsRepository,
  publications: publicationRepository,
} as const

type Collection = keyof typeof repositories

/** /present/:collection/:slug/:assetId — a PPTX attachment of a published record, as a slide show. */
export function PresentPage() {
  const t = useT()
  const navigate = useNavigate()
  const entry = useLocation()
  const { collection = '', slug = '', assetId = '' } = useParams()
  const valid = collection in repositories
  const detailPath = valid ? `/${collection}/${slug}` : '/'

  const { data, error } = useRepository(async () => {
    if (!valid) return null
    const record = await repositories[collection as Collection].getPublishedBySlug(slug)
    if (!record) return null
    const asset = withLegacyAssets(record).assets?.find((a) => a.id === assetId)
    if (!asset || !isSlideDeck(asset) || !isUploadUrl(asset.url)) return null
    return { title: record.title, asset }
  }, [collection, slug, assetId])

  usePageMetadata({ title: data ? `${data.title} · ${t('발표')}` : undefined, description: undefined, noindex: true })

  const config = useMemo<PresenterConfig | undefined>(() => {
    if (!data) return undefined
    const c = sanitizePresenterConfig(data.asset.presenter)
    // without a configured link, offer the article the deck belongs to
    return c.link || c.slideLinks ? c : { ...c, link: { text: `${location.host}${detailPath}`, href: detailPath } }
  }, [data, detailPath])

  const onBack = useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) navigate(-1)
    else navigate(detailPath, { replace: true })
  }, [navigate, detailPath])

  const onOpenLink = useCallback(
    (href: string) => {
      const safe = safeHref(href)
      if (!safe) return
      if (safe.startsWith('/')) navigate(safe)
      else window.location.assign(safe)
    },
    [navigate]
  )

  if (error || data === null) {
    return (
      <div className="slide-presenter present-page-message" role="alert">
        <p>{t(error ? '발표 자료를 불러오지 못했습니다' : '발표 자료를 찾을 수 없습니다.')}</p>
        <button type="button" className="sp-textbtn" onClick={onBack}>{t('돌아가기')}</button>
      </div>
    )
  }
  if (!data || !config) {
    return (
      <div className="slide-presenter present-page-message" role="status">
        <p>{t('슬라이드 준비 중')}</p>
      </div>
    )
  }
  return (
    <SlidePresenter
      source={data.asset.url}
      config={config}
      title={data.title}
      onBack={onBack}
      onOpenLink={onOpenLink}
      tapActions={actionsFor(collection, slug, assetId)}
      // Back to this history entry resumes at the same slide and step
      resumeKey={`${entry.pathname}#${entry.key}`}
    />
  )
}
