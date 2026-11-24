# TODO: remove the presenter test pages

`/slideshow-test` and `/redirect-test` are temporary, hidden pages (not linked,
noindex) for trying the slide presenter on a real deck. Remove them once the
presenter has been tested and real PowerPoint attachments are in use.

## Files to delete

- `src/features/presenter/SlideshowTestPage.tsx`: the `/slideshow-test` page
- `src/features/presenter/slideshowTest.ts`: its deck, links and tagged objects
- `src/features/presenter/slideshowIntro.ts`: its slide 0 (how-to slide built in code)
- `src/features/presenter/RedirectTestPage.tsx`: the `/redirect-test` page that
  placeholder links open
- `public/uploads/cc2ce4921c162e2aa2a9b6ab5254cd02962735fe30902667759b284a98adad10.pptx`:
  the test deck (47.8 MB). First check that no article attachment uses this URL;
  if one does, keep the file.

## Code to edit

- `src/app/router.tsx`: remove the `/slideshow-test` and `/redirect-test`
  routes (each has a "hidden test page" comment above it).
- Keep the general presenter features this page uses (`prepareDeck`,
  orientation-only objects, slide 0 support, `slideLinks`, `setLink`); they
  are part of the presenter, not of the test page.
- `src/features/presenter/pageActions.ts`: remove the `'slideshow-test'` entry
  and the `import { testLinks } from './slideshowTest'` line at the top.
- `firebase.json`: remove the two `X-Robots-Tag` header rules for
  `/slideshow-test{,/**}` and `/redirect-test{,/**}`. Keep the `/present/**` rule.

## Docs to update

- `docs/PRESENTER_ACTIONS.md`, section "Links per slide": the example uses
  `slideshowTest.ts` and `'slideshow-test'`. Keep the example but drop the
  sentence pointing to `/slideshow-test`.
- `docs/PRESENTER_ACTIONS.md`, section "Slides added in code": drop the last
  sentence (about `/slideshow-test` and `slideshowIntro.ts`).
- Delete this file.

## Check

```bash
grep -rn -e slideshow-test -e slideshowTest -e slideshowIntro -e redirect-test -e RedirectTestPage -e testLinks src docs firebase.json
```

It should print nothing. Then run `npm run lint`, `npm test` and `npm run build`.

Deleting the deck from `public/uploads` keeps it in the Git history; that is
expected (see [GitHub uploads](GITHUB_UPLOADS.md)).
