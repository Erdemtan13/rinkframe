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
