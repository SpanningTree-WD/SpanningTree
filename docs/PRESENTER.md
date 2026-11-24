# Slide presenter (PowerPoint)

PowerPoint (.pptx) attachments open in a full-screen, mobile-first slide show
at `/present/:collection/:slug/:assetId`. The presenter draws the deck itself
in the browser: no conversion service, no Office Online, and no file is loaded
from another host.

## Using it

1. In an article editor, choose **파일 첨부** and pick a `.pptx` (up to 50 MB).
   It uploads through the normal [GitHub upload pipeline](GITHUB_UPLOADS.md).
2. When the upload finishes, press **발표 설정** on the attachment:
   - **링크에 보이는 글자**: the text viewers see under the slide.
   - **링크가 여는 주소**: where the link really goes, either a path on this
     site (`/mathematics/…`) or an `https://` address. Empty = this article.
   - **누르면 동작하는 개체**: click objects on the slides to tag them, and
     give each an action number (0 = shake the link, the default; 4 and up
     are functions in code, see [Custom tap actions](PRESENTER_ACTIONS.md)).
     Alternatively, name an object `#nudge` or `#nudge5` in PowerPoint's
     Selection Pane.
3. Save the article. The public attachment list (and an inline
   `{{asset:…}}` block) shows **발표 보기** next to the download link.

## What a tagged object does: action numbers

Every tagged object carries an **action number**. Tapping it runs that action
and never advances the slide: 0 shakes the link (the default), 1 opens the
link, 2 goes to the next slide, 3 to the previous one. Numbers 4 and up run
functions written in code per page, in `src/features/presenter/pageActions.ts`.
Unknown numbers shake the link.

How to tag objects, set numbers and write those functions:
**[Custom tap actions](PRESENTER_ACTIONS.md)**.

## Controls

| Portrait | Landscape |
| --- | --- |
| Back arrow top left; previous · slide number · next directly under the slide; link text under them | Slide fills the height when both side strips keep ≥ 64 px; back arrow and round link on the left, controls stacked on the right |

- Tap the slide: next animation step or slide (like a click in PowerPoint).
  Swipe left/right: next/previous. Previous undoes one animation step, then
  shows the previous slide fully built.
- Tap the number: the phone's number pad opens immediately; the jump happens
  as soon as the number cannot get longer, or on Go/Done.
- Keyboard: → Space N Enter (next), ← P Backspace (previous), number + Enter,
  Home/End, B/W (black/white screen), Esc (leave).
- Hidden slides are skipped but reachable by number. Loop, kiosk and
  rehearsed timings from the deck are honored.

## Code map (`src/features/presenter`)

| Part | Files | Job |
| --- | --- | --- |
| Public API | `ui/SlidePresenter.tsx`, `config.ts` | `<SlidePresenter source config onBack />`; settings type and validation |
| Site glue | `PresentPage.tsx`, `ui/PresenterSettings.tsx` | route page; admin settings with the object picker |
| Engine | `engine/*` | unzip (lazy), XML with namespace normalization, themes, colors, master → layout → slide inheritance, text styles, preset/custom geometry, tables, charts, timing, transitions → `DeckModel` |
| Renderer | `render/*` | DOM + SVG drawing of a slide; fonts; media served as object URLs |
| Runtime | `runtime/*` | animation interpreter, transitions, navigation (`Player`) |

The engine interprets PowerPoint's stored animation behaviors (set, anim with
formulas, animEffect filters, motion paths, rotate, scale, color, media
commands) rather than re-implementing each preset, so all built-in and custom
animations play from the data PowerPoint saved.

## Fonts ("the renderer owns every file")

Office and Korean system fonts are mapped to bundled, metric-compatible open
fonts from Fontsource (Calibri → Carlito, Cambria → Caladea, Arial/Helvetica →
Arimo, Times → Tinos, Courier → Cousine, Georgia → Gelasio, 맑은 고딕 → Noto
Sans KR, 굴림/돋움 → Nanum Gothic, 바탕/궁서 → Nanum Myeongjo, …). The files are
part of the site build; only the glyph ranges a slide uses are downloaded,
and a slide is shown after its glyphs are loaded. Fonts embedded in the deck
are used when they are plain or obfuscated EOT/TTF. Add mappings in
`render/fonts.ts` (`MAP`).

## Not yet drawn exactly

- Embedded fonts compressed with MicroType Express (PowerPoint's default)
  fall back to the mapped open font.
- EMF/WMF/TIFF pictures (old clip art, some OLE previews) show a placeholder.
- 3D bevels/rotation, soft edges, artistic effects and WordArt warps render
  flat; complex 3D transitions (vortex, curtains, …) are approximations.
- Charts are drawn from their cached values (bar, line, area, pie, doughnut,
  scatter, radar, bubble); combo charts show their first chart type.
- Morph matches objects by name; it does not morph text by word/character.
- Online video, sounds on animations/transitions, ink, macros and custom
  shows are not played.

## Temporary test pages

`/slideshow-test` and `/redirect-test` are hidden test pages to be removed
later; see [TODO: remove the presenter test pages](TODO_REMOVE_TEST_PAGES.md).

## Checking a deck locally

Put decks in `.presenter-samples/` (git-ignored), run `npm run dev`, then open:

- `/presenter-dev.html?deck=<name>`: every slide, fully built (`&built=0` for start state)
- `/presenter-dev.html?deck=<name>&mode=ui&nudge=1:3`: the real presenter UI
  (`nudge=1:3:2` gives that object action 2; action 4 is a demo custom action: slide 3, then shake)
- `/presenter-dev.html?deck=<name>&mode=settings`: the admin settings panel

`npm test` runs `src/features/presenter/presenter.test.ts` (parser, geometry,
colors, timing, layout, settings, upload detection).
