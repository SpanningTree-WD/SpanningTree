import type { PartContext } from './fill'
import type { Action } from './model'
import type { XNode } from './xml'

/** Maps slide part names to their position in the deck, for slide-jump links. */
export type SlideIndex = Map<string, number>

/** Parses `a:hlinkClick` / `a:hlinkHover` into a presenter action. */
export function parseAction(node: XNode | undefined, ctx: PartContext, slides: SlideIndex): Action | undefined {
  if (!node) return undefined
  const action = node.a.action ?? ''
  const rel = ctx.pkg.rel(ctx.part, node.a['r:id'])
  if (action.startsWith('ppaction://hlinkshowjump')) {
    const jump = /jump=([a-z]+)/i.exec(action)?.[1]?.toLowerCase()
    const to = (
      {
        nextslide: 'next',
        previousslide: 'prev',
        firstslide: 'first',
        lastslide: 'last',
        endshow: 'end',
        lastslideviewed: 'lastViewed',
      } as const
    )[jump ?? '']
    return to ? { kind: 'jump', to } : { kind: 'none' }
  }
  if (action.startsWith('ppaction://hlinksldjump')) {
    if (rel && !rel.external) {
      const index = slides.get(rel.target)
      if (index !== undefined) return { kind: 'slide', index }
    }
    return { kind: 'none' }
  }
  if (action.startsWith('ppaction://media')) return { kind: 'media' }
  if (action.startsWith('ppaction://')) return { kind: 'none' } // macros, programs, custom shows, OLE verbs
  if (rel?.external && rel.target) {
    const url = rel.target.trim()
    // never execute script URLs found in a deck
    if (/^(javascript|vbscript|data):/i.test(url)) return { kind: 'none' }
    return { kind: 'url', url }
  }
  if (rel && !rel.external) {
    const index = slides.get(rel.target)
    if (index !== undefined) return { kind: 'slide', index }
  }
  return undefined
}
