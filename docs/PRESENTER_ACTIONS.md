# Custom tap actions for slide objects

In the [slide presenter](PRESENTER.md), tapping a **tagged object** on a slide
runs an action instead of advancing the slide. Which action runs is decided by
the object's **action number**.

| Number | What it does | Where it is defined |
| --- | --- | --- |
| 0 (default) | Shake the link | built in |
| 1 | Open the link | built in |
| 2 | Next slide | built in |
| 3 | Previous slide | built in |
| 4 and up | Anything you write | `src/features/presenter/pageActions.ts`, per page |

A number with no function behind it shakes the link, so a typo never leaves a
dead object. Numbers 0–3 cannot be replaced.

## Adding an action in 4 steps

### 1. Tag the object and give it a number

Pick **one** of these:

- **Admin editor:** open the article in `/admin` → **이 글의 사진·파일** →
  **발표 설정** on the .pptx. Click the object on the slide, then type the
  number (for example `4`) in the field next to it in the list. Save the
  article.
- **PowerPoint:** open the Selection Pane (Home → Arrange → Selection Pane)
  and put `#nudge4` in the object's name, for example `Proof box #nudge4`.
  Then upload the deck. A number set in the admin editor wins over the name.

### 2. Find the page key

Open the deck in the presenter. Its address looks like:

```
/present/mathematics/sylows-theorems/a1b2c3
         └─collection┘└──── slug ────┘└assetId┘
```

- `mathematics/sylows-theorems` applies to **every** deck on that article.
- `mathematics/sylows-theorems/a1b2c3` applies to **that deck only** and wins
  over the page key when both define the same number.

### 3. Write the function

Add it to `pageActions` in `src/features/presenter/pageActions.ts`:

```ts
export const pageActions: Record<string, TapActions> = {
  'mathematics/sylows-theorems': {
    // 4: jump to the proof slide and point at the link
    4: (tap, controls) => {
      controls.goToSlide(7)
      controls.shakeLink()
    },
    // 5: open a related article
    5: (tap, controls) => controls.openUrl('/mathematics/group-actions'),
  },
}
```

A function receives two arguments.

`tap` describes what was pressed:

| Field | Meaning |
| --- | --- |
| `slide` | slide number |
| `shapeId` | the object's id in the deck |
| `name` | the object's name from the Selection Pane |
| `action` | the action number |
| `element` | the object's element on the rendered slide (for visual effects) |

`controls` is what the function can do with the presenter:

| Call | Effect |
| --- | --- |
| `shakeLink()` | the link's shake (action 0) |
| `openLink()` | follow the deck's link, as if it was tapped |
| `openUrl(href)` | open a path on this site (`/…`) or an `https://` address; anything else is ignored |
| `next()` / `prev()` | next / previous step or slide |
| `goToSlide(n)` | jump to slide number `n` |
| `back()` | leave the presenter, like the back arrow |
| `setLink({ text, href? })` | switch the link; it appears instantly and starts its shake. Without `href` it is a placeholder that shows `text` and goes nowhere |
| `clearLink()` | gray the link out until the slide changes |

The function is ordinary TypeScript, so it can also do anything else a page
can, such as use `tap.element` for a visual effect or keep a counter.

### 4. Check it and publish

1. Run `npm run dev`, open the article and press **발표 보기**, then tap the
   object.
2. Run `npm test` and `npm run lint`.
3. Commit and push. The normal deployment publishes it; there is no data to
   migrate.

## Links per slide

Each slide starts with its own link, set in the deck's settings with
`slideLinks` (keyed by slide number). `null` means no link: the circle is
dimmed in landscape and the link text is hidden in portrait. Slides without an
entry use the deck's `link`, or no link if there is none.

When several objects on a slide each point to a different page, start the
slide with no link and let each object call `setLink`:

```ts
// livePresentation.ts
config: {
  slideLinks: { '6': { text: 'Mini Lecture Day', href: '/activities/…' } },
  nudgeTargets: [{ slide: 3, shapeId: '4', action: 4 }],
}
// pageActions.ts
'live-presentation': {
  4: (tap, c) => c.setLink({ text: '학부 수학 기초 강연' }), // placeholder: no page yet
}
```

`/live-presentation` is configured this way end to end; see
`src/features/presenter/livePresentation.ts`.

## Slides added in code

`<SlidePresenter prepareDeck={…}>` can change the parsed deck before it is
shown, for example to put a how-to slide in front without editing the .pptx.
Slides keep their own `number` (a slide numbered 0 shows as "0 / 9"), and
objects on code-built slides can set `orient: 'portrait' | 'landscape'` to
appear in one orientation only. `/live-presentation` adds such a slide 0 (how to
tap and use the link); see `src/features/presenter/introSlide.ts`.

## Good to know

- Tapping a tagged object never advances the slide, whatever the function does.
- Functions run in every visitor's browser: never put secrets or private data
  in them.
- Re-saving the deck in PowerPoint can change object ids. After uploading a new
  version, open **발표 설정** and check that the outlines still sit on the
  right objects. `#nudge` names survive re-saving.
- To try a function without the site, use the dev page:
  `/presenter-dev.html?deck=<name>&mode=ui&nudge=1:3:4` tags shape 3 on slide 1
  with number 4; that page defines a sample action 4 (go to slide 3, then
  shake the link).
