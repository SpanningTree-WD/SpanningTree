import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'

import { assetMarkup } from '../../components/content/articleMarkup'
import { fileExtension, isUploadUrl, PPTX_MEDIA_TYPE, validateUpload } from '../../services/uploads/uploadTypes'
import { isNudgeTarget, linkForSlide, nameTagAction, safeHref, sanitizeLink, sanitizePresenterConfig, taggedAction } from './config'
import { actionsFor, pageActions } from './pageActions'
import { resolveTapAction, type PresenterControls, type TapActions } from './taggedTap'
import { css, hex, resolveColor } from './engine/color'
import { parseDeck } from './engine/deck'
import { buildGeometry, hasPreset } from './engine/geometry'
import { autoNumber } from './engine/text'
import { parseTiming, timeFilter } from './engine/timing'
import { parseXml } from './engine/xml'
import { evaluate } from './runtime/formula'
import { computeLayout } from './ui/layout'

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'

describe('xml reader', () => {
  it('maps any namespace prefix to the canonical one and decodes entities', () => {
    const root = parseXml('<x:sld xmlns:x="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:d="http://schemas.openxmlformats.org/drawingml/2006/main"><d:t>A &amp; B &#x2014; &lt;C&gt;</d:t></x:sld>')
    expect(root.n).toBe('p:sld')
    expect(root.c[0].n).toBe('a:t')
    expect(root.c[0].t).toBe('A & B — <C>')
  })

  it('resolves mc:AlternateContent to a supported choice or the fallback', () => {
    const src = `<p:root ${NS} xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" xmlns:a14="http://schemas.microsoft.com/office/drawing/2010/main">
      <mc:AlternateContent><mc:Choice Requires="p14"><p14:vortex/></mc:Choice><mc:Fallback><p:fade/></mc:Fallback></mc:AlternateContent>
      <mc:AlternateContent><mc:Choice Requires="a14"><a14:m/></mc:Choice><mc:Fallback><p:pic/></mc:Fallback></mc:AlternateContent>
    </p:root>`
    const root = parseXml(src)
    expect(root.c.map((c) => c.n)).toEqual(['p14:vortex', 'p:pic'])
  })
})

describe('geometry', () => {
  it('knows every preset shape and draws an ellipse with arcs', () => {
    expect(hasPreset('rect')).toBe(true)
    expect(hasPreset('wedgeRoundRectCallout')).toBe(true)
    const g = buildGeometry({ n: 'a:prstGeom', a: { prst: 'ellipse' }, c: [], t: '' }, 100, 50)!
    expect(g.paths[0].d).toMatch(/^M/)
    expect(g.paths[0].d).toContain('A50 25')
  })

  it('honors adjust values', () => {
    const avLst = { n: 'a:avLst', a: {}, c: [{ n: 'a:gd', a: { name: 'adj', fmla: 'val 50000' }, c: [], t: '' }], t: '' }
    const round = buildGeometry({ n: 'a:prstGeom', a: { prst: 'roundRect' }, c: [avLst], t: '' }, 200, 100)!
    // corner radius = 50 % of the short side / 2 = 50
    expect(round.paths[0].d).toContain('A50 50')
  })
})

describe('colors', () => {
  it('applies theme mapping and luminance modifiers', () => {
    const ctx = { scheme: { accent1: hex('4472C4'), dk1: hex('000000') }, map: { tx1: 'dk1' } }
    const node = parseXml(`<a:schemeClr ${NS} val="accent1"><a:lumMod val="75000"/></a:schemeClr>`)
    const c = resolveColor(node, ctx)!
    expect(c.r).toBeLessThan(0x44)
    expect(css(resolveColor(parseXml(`<a:schemeClr ${NS} val="tx1"/>`), ctx)!)).toBe('rgb(0, 0, 0)')
    const alpha = resolveColor(parseXml(`<a:srgbClr ${NS} val="FF0000"><a:alpha val="50000"/></a:srgbClr>`), ctx)!
    expect(alpha.a).toBe(0.5)
  })
})

describe('text', () => {
  it('formats PowerPoint numbering schemes', () => {
    expect(autoNumber('arabicPeriod', 3)).toBe('3.')
    expect(autoNumber('romanUcParenR', 4)).toBe('IV)')
    expect(autoNumber('alphaLcParenBoth', 2)).toBe('(b)')
    expect(autoNumber('circleNumDbPlain', 1)).toBe('①')
  })
})

describe('animation formulas', () => {
  it('evaluates PowerPoint expressions', () => {
    expect(evaluate('#ppt_x+#ppt_w/2', { '#ppt_x': 0.5, '#ppt_w': 0.2 })).toBeCloseTo(0.6)
    expect(evaluate('0-#ppt_w/2', { '#ppt_w': 0.4 })).toBeCloseTo(-0.2)
    expect(evaluate('sin(pi/2)*$', { $: 2 })).toBeCloseTo(2)
  })

  it('maps time filters', () => {
    const f = timeFilter('0,0; .2,.5; .8,.5; 1,0')!
    expect(f(0.5)).toBeCloseTo(0.5)
    expect(f(1)).toBe(0)
  })

  it('marks shapes with an entrance first as initially hidden', () => {
    const timing = parseXml(`<p:timing ${NS}><p:tnLst><p:par><p:cTn id="1" nodeType="tmRoot"><p:childTnLst><p:seq><p:cTn id="2" nodeType="mainSeq"><p:childTnLst>
      <p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst><p:childTnLst><p:par><p:cTn id="4"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
        <p:par><p:cTn id="5" presetID="10" presetClass="entr" nodeType="clickEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
          <p:set><p:cBhvr><p:cTn id="6" dur="1"/><p:tgtEl><p:spTgt spid="7"/></p:tgtEl><p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>
          <p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="7" dur="500"/><p:tgtEl><p:spTgt spid="7"/></p:tgtEl></p:cBhvr></p:animEffect>
        </p:childTnLst></p:cTn></p:par>
      </p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>
    </p:childTnLst></p:cTn></p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`)
    const t = parseTiming(timing)
    expect(t.steps).toHaveLength(1)
    expect(t.steps[0].auto).toBe(false)
    expect(t.steps[0].duration).toBe(500)
    expect(t.initiallyHidden).toEqual([{ shapeId: '7' }])
  })
})

describe('presenter settings', () => {
  it('only allows same-site paths and https links', () => {
    expect(safeHref('/mathematics/mst')).toBe('/mathematics/mst')
    expect(safeHref('https://example.org/a')).toBe('https://example.org/a')
    expect(safeHref('javascript:alert(1)')).toBeUndefined()
    expect(safeHref('//evil.example')).toBeUndefined()
    expect(sanitizePresenterConfig({ link: { text: 'x', href: 'javascript:1' } })).toEqual({})
  })

  it('keeps valid nudge targets and matches them by id, name or #nudge tag', () => {
    const config = sanitizePresenterConfig({ nudgeTargets: [{ slide: 2, shapeId: '5', name: 'Proof' }, { slide: -1, shapeId: '1' }, { slide: 2, shapeId: '5' }] })
    expect(config.nudgeTargets).toEqual([{ slide: 2, shapeId: '5', name: 'Proof' }])
    expect(isNudgeTarget(config, 2, '5', '')).toBe(true)
    expect(isNudgeTarget(config, 3, '5', '')).toBe(false)
    expect(isNudgeTarget(config, 2, '9', 'Proof')).toBe(true)
    expect(isNudgeTarget(undefined, 1, '1', 'Read more #nudge')).toBe(true)
  })
})

describe('action numbers', () => {
  it('keeps valid action numbers and drops 0, negatives and fractions', () => {
    const c = sanitizePresenterConfig({
      nudgeTargets: [
        { slide: 1, shapeId: '2', action: 2 },
        { slide: 1, shapeId: '3', action: 0 },
        { slide: 1, shapeId: '4', action: -1 },
        { slide: 1, shapeId: '5', action: 1.5 },
      ],
    })
    expect(c.nudgeTargets?.map((t) => t.action)).toEqual([2, undefined, undefined, undefined])
  })

  it('reads numbers from #nudge names and lets admin picks win', () => {
    expect(nameTagAction('Proof #nudge')).toBe(0)
    expect(nameTagAction('Proof #nudge12')).toBe(12)
    expect(nameTagAction('Proof')).toBeUndefined()
    const config = sanitizePresenterConfig({ nudgeTargets: [{ slide: 2, shapeId: '7', action: 3 }] })
    expect(taggedAction(config, 2, '7', 'Box #nudge1')).toBe(3)
    expect(taggedAction(config, 2, '8', 'Box #nudge1')).toBe(1)
    expect(taggedAction(config, 2, '9', 'Box')).toBeUndefined()
  })

  it('runs page functions for 4+, built-ins for 0–3, and shakes for anything else', () => {
    const calls: string[] = []
    const log = (s: string) => {
      calls.push(s)
    }
    const controls: PresenterControls = {
      shakeLink: () => log('shake'),
      openLink: () => log('link'),
      openUrl: (h) => log(`url ${h}`),
      next: () => log('next'),
      prev: () => log('prev'),
      goToSlide: (n) => log(`slide ${n}`),
      back: () => log('back'),
      setLink: (l) => log(`set ${l.text}`),
      clearLink: () => log('clear'),
    }
    const custom: TapActions = {
      2: () => log('should not replace a built-in'),
      4: (_t, c) => {
        c.goToSlide(5)
        c.shakeLink()
      },
    }
    const hit = { slide: 1, shapeId: '3', name: '', action: 4, element: {} as HTMLElement }
    for (const n of [4, 2, 9, undefined]) resolveTapAction(n, custom)(hit, controls)
    expect(calls).toEqual(['slide 5', 'shake', 'next', 'shake', 'shake'])
  })

  it('looks up functions per page, with deck-specific ones winning', () => {
    const page = () => 'page'
    const deck = () => 'deck'
    pageActions['mathematics/mst'] = { 4: page, 5: page }
    pageActions['mathematics/mst/deck1'] = { 5: deck }
    try {
      expect(actionsFor('mathematics', 'mst', 'deck1')).toEqual({ 4: page, 5: deck })
      expect(actionsFor('mathematics', 'mst', 'other')).toEqual({ 4: page, 5: page })
      expect(actionsFor('activities', 'none', 'x')).toEqual({})
    } finally {
      delete pageActions['mathematics/mst']
      delete pageActions['mathematics/mst/deck1']
    }
  })
})

describe('per-slide links', () => {
  it('accepts slide 0 for code-built slides', () => {
    const c = sanitizePresenterConfig({ slideLinks: { '0': null }, nudgeTargets: [{ slide: 0, shapeId: 'intro-title', action: 11 }] })
    expect(c.slideLinks).toEqual({ '0': null })
    expect(c.nudgeTargets).toEqual([{ slide: 0, shapeId: 'intro-title', action: 11 }])
  })

  it('keeps placeholders, drops unsafe addresses and reads per-slide entries', () => {
    expect(sanitizeLink({ text: '학부 수학 기초 강연' })).toEqual({ text: '학부 수학 기초 강연' })
    expect(sanitizeLink({ text: 'x', href: 'javascript:alert(1)' })).toBeUndefined()
    expect(sanitizeLink({ text: '', href: '/a' })).toEqual({ text: '/a', href: '/a' })
    const c = sanitizePresenterConfig({
      link: { text: 'home', href: '/' },
      slideLinks: { '5': null, '6': { text: 'MLD', href: '/activities/mld' }, '-1': { text: 'bad' }, '7': { text: 'x', href: 'http://evil' } },
    })
    expect(c.slideLinks).toEqual({ '5': null, '6': { text: 'MLD', href: '/activities/mld' } })
    expect(linkForSlide(c, 5)).toBeNull()
    expect(linkForSlide(c, 6)).toEqual({ text: 'MLD', href: '/activities/mld' })
    expect(linkForSlide(c, 1)).toEqual({ text: 'home', href: '/' })
    expect(linkForSlide({}, 1)).toBeNull()
  })
})

describe('layout', () => {
  it('fills the height in landscape when the side strips keep 64 px', () => {
    const l = computeLayout(852, 393, 16 / 9, 0)
    expect(l.orient).toBe('landscape')
    expect(l.box.h).toBe(393)
    expect(l.box.x).toBeGreaterThanOrEqual(64)
  })

  it('shrinks the slide instead of the controls on narrow landscape screens', () => {
    const l = computeLayout(667, 375, 16 / 9, 0)
    expect(l.box.x).toBe(64)
    expect(l.box.h).toBeLessThan(375)
    // back arrow and link follow the slide's edges, not the screen's
    expect(l.back.y).toBe(l.box.y + 10)
    expect(l.link.y + l.link.h).toBe(l.box.y + l.box.h - 12)
  })

  it('stacks slide, controls and link in portrait below the top inset', () => {
    const l = computeLayout(393, 852, 16 / 9, 59)
    expect(l.orient).toBe('portrait')
    expect(l.back.y).toBe(63)
    expect(l.ctrl.y).toBeCloseTo(l.box.y + l.box.h + 6)
    expect(l.link.y).toBe(l.ctrl.y + 52)
  })
})

// ---------- a tiny but complete .pptx ----------

function samplePptx(): Uint8Array {
  const files: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`,
    'ppt/presentation.xml': `<p:presentation ${NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/><p:sldId id="257" r:id="rId4"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>`,
    'ppt/theme/theme1.xml': `<a:theme ${NS} name="T"><a:themeElements><a:clrScheme name="c"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2><a:accent1><a:srgbClr val="214D36"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2><a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4><a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6><a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme><a:fontScheme name="f"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/><a:font script="Hang" typeface="맑은 고딕"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="s"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
    'ppt/slideMasters/slideMaster1.xml': `<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="838200" y="365125"/><a:ext cx="10515600" cy="1325563"/></a:xfrm></p:spPr><p:txBody><a:bodyPr anchor="ctr"/><a:p><a:r><a:t>Title</a:t></a:r></a:p></p:txBody></p:sp>
    </p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
    <p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="4400"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mj-lt"/><a:ea typeface="+mj-ea"/></a:defRPr></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr marL="228600" indent="-228600"><a:buFont typeface="Arial"/><a:buChar char="•"/><a:defRPr sz="2800"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`,
    'ppt/slideMasters/_rels/slideMaster1.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`,
    'ppt/slideLayouts/slideLayout1.xml': `<p:sldLayout ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>`,
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`,
    'ppt/slides/slide1.xml': `<p:sld ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>
      <p:sp><p:nvSpPr><p:cNvPr id="2" name="Title 1"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:p><a:r><a:rPr lang="ko-KR"/><a:t>최소 신장 트리</a:t></a:r></a:p></p:txBody></p:sp>
      <p:sp><p:nvSpPr><p:cNvPr id="7" name="Proof #nudge"><a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=nextslide"/></p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm rot="5400000"><a:off x="1270000" y="2540000"/><a:ext cx="2540000" cy="1270000"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:schemeClr val="accent1"><a:lumMod val="75000"/></a:schemeClr></a:solidFill></p:spPr><p:txBody><a:bodyPr/><a:p><a:pPr><a:buAutoNum type="arabicParenR"/></a:pPr><a:r><a:rPr sz="2000" b="1"/><a:t>Step</a:t></a:r></a:p><a:p><a:pPr><a:buAutoNum type="arabicParenR"/></a:pPr><a:r><a:t>Step</a:t></a:r></a:p></p:txBody></p:sp>
    </p:spTree></p:cSld><p:transition spd="med"><p:push dir="u"/></p:transition></p:sld>`,
    'ppt/slides/_rels/slide1.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`,
    'ppt/slides/slide2.xml': `<p:sld ${NS} show="0"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sld>`,
    'ppt/slides/_rels/slide2.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`,
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))
}

describe('deck parser', () => {
  const { deck } = parseDeck(samplePptx())

  it('reads slide size, slides and hidden flags', () => {
    expect(deck.width).toBe(960)
    expect(deck.height).toBe(540)
    expect(deck.slides).toHaveLength(2)
    expect(deck.slides[1].hidden).toBe(true)
    expect(deck.slides[0].transition).toMatchObject({ type: 'push', dir: 'u', dur: 750 })
  })

  it('inherits placeholder position and title style from the master', () => {
    const title = deck.slides[0].elements.find((e) => e.kind === 'shape' && e.placeholder?.type === 'title')
    expect(title).toMatchObject({ x: 66, y: 28.75 })
    if (title?.kind !== 'shape') throw new Error('title missing')
    const run = title.text!.paragraphs[0].runs[0]
    expect(run.props.size).toBe(44)
    expect(title.text!.anchor).toBe('ctr')
    // Korean text uses the theme's Hangul font for East Asian characters
    expect(run.props.font.latin).toBe('Calibri Light')
    expect(run.props.font.ea).toBe('맑은 고딕')
  })

  it('resolves fills, rotation, numbering and shape actions', () => {
    const shape = deck.slides[0].elements.find((e) => e.id === '7')
    if (shape?.kind !== 'shape') throw new Error('shape missing')
    expect(shape.rot).toBe(90)
    expect(shape.fill.type).toBe('solid')
    expect(shape.geometry?.preset).toBe('roundRect')
    expect(shape.text!.paragraphs.map((p) => (p.bullet.type === 'num' ? p.bullet.text : ''))).toEqual(['1)', '2)'])
    expect(shape.action).toEqual({ kind: 'jump', to: 'next' })
    expect(isNudgeTarget(undefined, 1, shape.id, shape.name)).toBe(true)
  })
})

describe('article attachments', () => {
  it('shows a present link and a download link for PowerPoint assets', () => {
    const url = `/uploads/${'b'.repeat(64)}.pptx`
    const html = assetMarkup({ id: 'deck1', fileName: 'talk.pptx', mediaType: PPTX_MEDIA_TYPE as never, size: 2048, url }, (s) => s, '/present/mathematics/mst')
    expect(html).toContain('href="/present/mathematics/mst/deck1"')
    expect(html).toContain(`href="${url}"`)
    expect(html).toContain('PowerPoint')
  })
})

describe('PPTX uploads', () => {
  it('detects .pptx files and accepts them up to 50 MB', () => {
    const bytes = samplePptx()
    expect(fileExtension(bytes)).toBe('pptx')
    expect(validateUpload(bytes, PPTX_MEDIA_TYPE)).toBe('pptx')
    expect(() => validateUpload(bytes, 'application/pdf')).toThrow()
    expect(isUploadUrl(`/uploads/${'a'.repeat(64)}.pptx`)).toBe(true)
  })

  it('rejects other zip files', () => {
    const docx = zipSync({ '[Content_Types].xml': strToU8('<Types/>'), 'word/document.xml': strToU8('<w/>') })
    expect(fileExtension(docx)).toBeNull()
  })
})
