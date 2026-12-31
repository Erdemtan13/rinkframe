# Pitchframe
Football goal and save replays from real tracking data. Plain static files: no server, no build step.

## Publish on GitHub Pages
1. Create a repository and upload the contents of this folder (including `.nojekyll`) to its root.
2. Settings → Pages → Source: **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. After a minute the site is at `https://<your-name>.github.io/<repo>/`.

## Run locally
`python -m http.server` and open http://localhost:8000

## Names
The data is anonymised. To show names, edit `data/names.json`:
`{"match1":{"home_9":"Alex Morgan"}}`

## Data
[Metrica Sports sample data](https://github.com/metrica-sports/sample-data). Keep the credit in the footer.
`python tools/build_data.py` rebuilds `data/` (downloads about 130 MB into `tools/raw/`).
