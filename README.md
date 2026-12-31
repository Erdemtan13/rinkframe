# Rinkframe

## Publish on GitHub Pages
1. Create a repository and upload the contents of this folder, including the hidden `.github` folder, to the `main` branch.
2. Settings → Pages → Source: **GitHub Actions**.
3. Actions → "Publish to GitHub Pages" → Run workflow. The site's address is shown when it finishes.

It then refreshes once a day with the last two days of games. Older dates aren't included.
GitHub may pause the daily run if the repository has had no activity for about two months.

## Run locally (any date)
`python serve.py` and open http://localhost:8000

## Before you publish
A GitHub Pages site is normally public. This one republishes NHL tracking data, player photos and team logos,
which belong to the NHL and its teams. They can ask for it to be taken down.

## Translations (Tolgee)
Every word of UI text lives in one file: `i18n/en.json` (Tolgee Native JSON —
flat dotted keys, ICU MessageFormat placeholders). To get community translations:

1. In Tolgee, create a project with English as the base language and import
   `i18n/en.json` (Import → Tolgee Native JSON / JSON ICU).
2. Translators translate in Tolgee. Placeholders like `{name}` and plurals like
   `{count, plural, one {# match} other {# matches}}` must be kept as-is —
   only the words around them change.
3. Export each finished language as Tolgee Native JSON and drop the file into
   `i18n/` named by its language code, e.g. `i18n/fr.json`, `i18n/de.json`.
4. Add one line per language to the `LANGUAGES` list at the top of
   `js/i18n.js`, e.g. `{code:'fr',name:'Français'},` — the language picker in
   the header appears automatically once there is more than one language.
5. Commit and push. Untranslated keys fall back to English automatically, so a
   half-finished language is safe to ship.

Visitors get their browser language if available; `?lang=fr` forces one.
