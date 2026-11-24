export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Layout {
  orient: 'portrait' | 'landscape'
  /** area that responds to taps and swipes */
  stage: Rect
  /** the slide itself */
  box: Rect
  back: Rect
  ctrl: Rect
  link: Rect
}

/**
 * Positions for the presenter chrome (see the approved mockup).
 * Portrait: slide, controls and link form one centered group below the back arrow;
 * only the top safe area is respected.
 * Landscape: the slide fills the height when both side strips keep at least
 * 64 px; the left strip holds back + link, the right strip the slide controls.
 */
export function computeLayout(W: number, H: number, ratio: number, topInset: number): Layout {
  if (W < H) {
    const top = topInset
    const bottom = 12
    const ctrlH = 52
    const linkH = 44
    const gapA = 6
    const areaTop = top + 56
    const areaH = Math.max(80, H - bottom - areaTop)
    const extra = gapA + ctrlH + linkH
    let w = W
    let h = w / ratio
    if (h + extra > areaH) {
      h = Math.max(40, areaH - extra)
      w = h * ratio
    }
    const gTop = Math.max(0, (areaH - (h + extra)) / 2)
    const boxY = areaTop + gTop
    const ctrlY = boxY + h + gapA
    return {
      orient: 'portrait',
      stage: { x: 0, y: areaTop, w: W, h: areaH },
      box: { x: (W - w) / 2, y: boxY, w, h },
      back: { x: 4, y: top + 4, w: 48, h: 48 },
      ctrl: { x: 4, y: ctrlY, w: W - 8, h: ctrlH },
      link: { x: 16, y: ctrlY + ctrlH, w: W - 32, h: linkH },
    }
  }
  const minStrip = 64
  let h = H
  let w = h * ratio
  let boxY = 0
  if (W - w < 2 * minStrip) {
    w = Math.max(40, W - 2 * minStrip)
    h = w / ratio
    boxY = (H - h) / 2
  }
  const strip = (W - w) / 2
  const lean = Math.min(6, Math.max(0, (strip - 48) / 2))
  const ctrlH = 48 * 2 + 36 + 19 * 2
  return {
    orient: 'landscape',
    stage: { x: 0, y: 0, w: W, h: H },
    box: { x: strip, y: boxY, w, h },
    // back arrow and link line up with the slide's top and bottom, not the screen's
    back: { x: (strip - 48) / 2 + lean, y: boxY + 10, w: 48, h: 48 },
    ctrl: { x: W - strip, y: (H - ctrlH) / 2, w: strip, h: ctrlH },
    link: { x: Math.max(0, lean - 1.5), y: boxY + h - 12 - 52, w: strip, h: 52 },
  }
}
