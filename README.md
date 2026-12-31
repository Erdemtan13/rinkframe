# Rinkframe

**Every goal, from any seat.**

Rinkframe turns the NHL's goal-replay tracking data into watchable replays:
pick a game, pick a goal or a save, and watch the play unfold in 3D from
whatever camera angle you like — broadcast, top-down, or behind the net.

Live site: https://erdemtan13.github.io/rinkframe/

## Features

### Games
- Browse finished NHL games by date, with team logos and final scores
- A wall of shuffling team logos on the home page, because why not

### 3D replay
- Every goal and save from the game, in order, filterable by goals/saves
- Recorded player and puck positions (about ten per second) around each play
- Camera angles: **Broadcast**, **Top down**, **Behind the net**
- **Follow puck** and **Follow player** camera modes
- Slow-mo replay with a broadcast-style wipe, then back to full speed
- Play/pause, timeline scrubber, playback speed (0.25×–2×)
- Optional player trails, name labels, and smooth (interpolated) motion
- Click any player to see their speed and distance covered in the clip
- Score bug, goal overlay with scorer, assists and shot type
- Shot analysis: release speed, angle from centre, distance out, and where
  the puck crossed the goal line
- Saves get a reconstruction when the NHL didn't track the play (shot spot
  and players are real, movement is animated)

### 2D mode
- Top-down board view with team-logo player markers
- Five themes: Normal, Chalkboard, Whiteboard, Plan board, Blueprint

### Match info
A full-screen, TV-style pre-match show:
- Match preview, officials, and head coaches
- Each team's last matches and form (W / OTL / L)
- Full squads by position — forwards, defence, goalies
- A profile slide per player: position, goals/saves in recent matches,
  a shot map (goals, saves, misses), and a heatmap of where they skated
  during tracked goal sequences

### Languages
The interface is available in **English, Français and Türkçe**, picked
automatically from your browser language, switchable from the dropdown in
the header, or forced with `?lang=fr` / `?lang=tr` in the URL.

## Help translate 🌍

Translations are community-powered through Tolgee:

**👉 https://app.tolgee.io/projects/37627**

Pick a language (or request a new one) and translate away — every string in
the interface lives there. Two rules:

- Keep placeholders like `{name}` exactly as they are — only translate the
  words around them.
- Keep plural blocks like `{count, plural, one {# match} other {# matches}}`
  intact; translate the words inside each form.

Untranslated strings simply fall back to English, so partial translations
are welcome.

### How translations reach the site (maintainer notes)
Every word of UI text lives in one file: `i18n/en.json` (Tolgee Native JSON —
flat dotted keys, ICU MessageFormat placeholders).

1. Import `i18n/en.json` into the Tolgee project above as the base language
   (Import → Tolgee Native JSON / JSON ICU) whenever strings change.
2. Export each finished language as Tolgee Native JSON and drop the file into
   `i18n/` named by its language code, e.g. `i18n/fr.json`, `i18n/de.json`.
3. Add one line per new language to the `LANGUAGES` list at the top of
   `js/i18n.js`, e.g. `{code:'de',name:'Deutsch'},` — it then appears in the
   header dropdown automatically.
4. Commit and push.

## How it works

The NHL publishes undocumented feeds with player/puck tracking for the
seconds around each goal (no full-game tracking). Rinkframe republishes a
static copy of the last few days of games so it can live on GitHub Pages:

- A GitHub Action runs daily (`tools/fetch_data.py`), downloads the feeds,
  and bakes them into `data/` before deploying to Pages.
- Team logos are served locally from `logos/` (dark + light SVGs for all
  32 teams) instead of hot-linking the NHL, which rate-limits requests.
- Locally, `serve.py` relays the live feeds so any date works.

Sphere bodies, hands, facing direction, puck height and the arena are
for show — the positions are the real recorded ones.

## Publish on GitHub Pages

1. Create a repository and upload the contents of this folder, including the
   hidden `.github` folder, to the `main` branch.
2. Settings → Pages → Source: **GitHub Actions**.
3. Actions → "Publish to GitHub Pages" → Run workflow. The site's address is
   shown when it finishes.

It then refreshes once a day with the last few days of games. Older dates
aren't included. GitHub may pause the daily run if the repository has had no
activity for about two months.

## Run locally (any date)

```
python serve.py
```

then open http://localhost:8000

## Disclaimer

Unofficial, personal use only, not affiliated with the NHL. Tracking data,
player photos and team logos belong to the NHL and its teams — a public
GitHub Pages site republishes them, and they can ask for it to be taken down.
