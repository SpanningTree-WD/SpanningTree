/**
 * Development harness: renders every slide of a sample deck as a grid
 * (for comparing against PowerPoint) and offers a bare present mode.
 * Usage: /presenter-dev.html?deck=<file name in .presenter-samples without .pptx>
 *   &mode=phones&nudge=1:3   portrait and landscape presenters side by side
 */
import { parseDeck } from '../engine/deck'
import { registerEmbeddedFonts, ensureSlideFonts } from '../render/fonts'
import { MediaStore } from '../render/media'
import { renderSlide } from '../render/slide'
import { fitText } from '../render/text'
import { SlideAnimator } from '../runtime/animator'
import { Player } from '../runtime/player'

const params = new URLSearchParams(location.search)
const name = params.get('deck') ?? 'spanning'
const mode = params.get('mode') ?? 'grid'
const root = document.getElementById('root')!
document.body.style.cssText = 'margin:0;font:14px system-ui;background:#2b2b2b;color:#eee'

async function main() {
  if (mode === 'phones') {
    // Portrait and landscape phones side by side, each a live presenter in a correctly sized frame,
    // so the portrait layout can be tested from a desktop browser.
    const inner = new URLSearchParams(params)
    inner.set('mode', 'ui')
    document.body.style.cssText = 'margin:0;background:#2b2b2b;color:#eee;font:14px system-ui'
    const wrap = document.createElement('div')
    wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:24px;padding:24px;align-items:flex-start'
    for (const [label, w, h] of [['Portrait 393 × 852', 393, 852], ['Landscape 852 × 393', 852, 393]] as const) {
      const card = document.createElement('div')
      const title = document.createElement('div')
      title.textContent = label
      title.style.marginBottom = '8px'
      const frame = document.createElement('iframe')
      frame.src = `${location.pathname}?${inner}`
      frame.title = label
      frame.style.cssText = `width:${w}px;height:${h}px;border:10px solid #111;border-radius:36px;background:#000;display:block`
      card.append(title, frame)
      wrap.appendChild(card)
    }
    root.replaceWith(wrap)
    return
  }
  if (mode === 'ui') {
    const { mountUi } = await import('./harnessUi')
    document.body.style.cssText = 'margin:0'
    mountUi(root, `/.presenter-samples/${name}.pptx`, params)
    return
  }
  if (mode === 'settings') {
    const { mountSettings } = await import('./harnessUi')
    mountSettings(root, `/.presenter-samples/${name}.pptx`)
    return
  }
  const t0 = performance.now()
  const bytes = new Uint8Array(await (await fetch(`/.presenter-samples/${name}.pptx`)).arrayBuffer())
  const parsed = parseDeck(bytes)
  const media = new MediaStore(parsed.pkg)
  const unsupportedFonts = await registerEmbeddedFonts(parsed.deck, media)
  const { deck } = parsed
  const info = document.createElement('div')
  info.style.cssText = 'padding:8px 12px;position:sticky;top:0;background:#111;z-index:10'
  info.textContent = `${name}: ${deck.slides.length} slides · ${deck.width.toFixed(0)}×${deck.height.toFixed(0)}pt · parsed in ${(performance.now() - t0).toFixed(0)} ms · fonts: ${deck.fonts.join(', ')} · embedded not decoded: ${unsupportedFonts.join(', ') || '–'} · warnings: ${deck.warnings.join(' | ') || '–'}`
  root.appendChild(info)
  ;(window as unknown as { __deck: unknown }).__deck = deck

  if (mode === 'present') {
    const stage = document.createElement('div')
    const frame = document.createElement('div')
    frame.style.cssText = 'position:relative;margin:12px auto;overflow:hidden;background:#000'
    const scale = Math.min((innerWidth - 24) / deck.width, (innerHeight - 120) / deck.height)
    frame.style.width = `${deck.width * scale}px`
    frame.style.height = `${deck.height * scale}px`
    stage.style.transformOrigin = '0 0'
    stage.style.transform = `scale(${scale})`
    frame.appendChild(stage)
    root.appendChild(frame)
    const status = document.createElement('div')
    status.style.cssText = 'text-align:center'
    root.appendChild(status)
    const player = new Player(stage, parsed, {
      media,
      onState: (s) => (status.textContent = `slide ${s.number}/${s.total} · step ${s.step}/${s.steps}${s.ended ? ' · END' : ''}`),
      onTagged: (hit) => (status.textContent += ` · TAGGED ${hit.slide}:${hit.shapeId} action ${hit.action}`),
      taggedAction: () => undefined,
      onOpenUrl: (u) => (status.textContent += ` · URL ${u}`),
    })
    ;(window as unknown as { __player: unknown }).__player = player
    frame.addEventListener('click', (e) => player.tap(e.target))
    addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === ' ') void player.next()
      if (e.key === 'ArrowLeft') void player.prev()
    })
    await player.start(Number(params.get('slide') ?? 1) - 1)
    return
  }

  const grid = document.createElement('div')
  grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:16px;padding:16px'
  root.appendChild(grid)
  const width = Number(params.get('w') ?? 560)
  for (const slide of deck.slides) {
    await ensureSlideFonts(slide)
    const card = document.createElement('div')
    const scale = width / deck.width
    card.style.cssText = `width:${width}px;height:${deck.height * scale + 22}px`
    const label = document.createElement('div')
    label.textContent = `Slide ${slide.number}${slide.hidden ? ' (hidden)' : ''} · ${slide.timing.steps.length} steps · ${slide.transition?.type ?? 'no transition'}`
    const frame = document.createElement('div')
    frame.style.cssText = `width:${width}px;height:${deck.height * scale}px;overflow:hidden;position:relative;background:#fff`
    const r = renderSlide(slide, deck, media)
    r.root.style.transformOrigin = '0 0'
    r.root.style.transform = `scale(${scale})`
    frame.appendChild(r.root)
    card.append(label, frame)
    grid.appendChild(card)
    fitText(r.root)
    // show the fully built state so every object is visible
    new SlideAnimator(slide, r, { slideWidth: deck.width, slideHeight: deck.height }).showStep(params.get('built') === '0' ? 0 : slide.timing.steps.length)
  }
}

main().catch((e) => {
  root.textContent = `Failed: ${(e as Error).stack ?? e}`
})
