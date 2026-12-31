#!/usr/bin/env python3
"""Build a static copy of Rinkframe, with the NHL data inside, for GitHub Pages.
GitHub Pages can't run serve.py and the NHL's feeds can't be read from a browser,
so this downloads them ahead of time.   python tools/fetch_data.py [--days 2] [--out _site]"""
import argparse, concurrent.futures, datetime, json, os, shutil, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROUTES = {'api/': 'https://api-web.nhle.com/v1/', 'sprites/': 'https://wsr.nhle.com/sprites/'}
TEAMS = 'ANA BOS BUF CGY CAR CHI COL CBJ DAL DET EDM FLA LAK MIN MTL NSH NJD NYI NYR OTT PHI PIT SJS SEA STL TBL TOR UTA VAN VGK WSH WPG'.split()
FINISHED = ('OFF', 'FINAL')

def get(path):
    """Download one feed; path is the same one the pages ask for."""
    prefix = path.split('/')[0] + '/'
    req = urllib.request.Request(ROUTES[prefix] + path[len(prefix):],
                                 headers={'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.nhl.com/'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

class Site:
    def __init__(self, out):
        self.data, self.done, self.failed = os.path.join(out, 'data'), {}, []

    def save(self, path):
        """Fetch once, store under data/, and return the bytes (None if it can't be had)."""
        if path not in self.done:
            body = None
            for attempt in (1, 2, 3):
                try:
                    body = get(path); break
                except Exception as e:
                    if attempt == 3 or getattr(e, 'code', 0) == 404:
                        self.failed.append(f'{path}: {e}'); break
                    time.sleep(2 * attempt)
            if body is not None:
                file = os.path.join(self.data, *path.split('/'))
                os.makedirs(os.path.dirname(file), exist_ok=True)
                open(file, 'wb').write(body)
            self.done[path] = body
        return self.done[path]

    def json(self, path):
        body = self.save(path)
        try:
            return json.loads(body) if body else {}
        except ValueError:
            return {}

def sprite(url):
    return url[url.index('/sprites/') + 1:]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--days', type=int, default=2, help='how many past days of games to include')
    ap.add_argument('--out', default=os.path.join(ROOT, '_site'))
    args = ap.parse_args()
    shutil.rmtree(args.out, ignore_errors=True)
    shutil.copytree(ROOT, args.out, ignore=shutil.ignore_patterns('.git*', '_site', 'data', 'tools', '*.py', '__pycache__'))
    open(os.path.join(args.out, '.nojekyll'), 'w').close()
    site, dates, tracking, history = Site(args.out), [], set(), set()

    for back in range(1, args.days + 8):  # look further back if there were days without games
        day = (datetime.date.today() - datetime.timedelta(days=back)).isoformat()
        games = [g for g in site.json(f'api/score/{day}').get('games', []) if g.get('gameState') in FINISHED]
        if not games:
            continue
        dates.append(day)
        for g in games:
            gid = g['id']
            landing = site.json(f'api/gamecenter/{gid}/landing')
            site.json(f'api/gamecenter/{gid}/play-by-play'); site.json(f'api/gamecenter/{gid}/right-rail')
            tracking.update(sprite(x['pptReplayUrl']) for p in landing.get('summary', {}).get('scoring', [])
                            for x in p.get('goals', []) if x.get('pptReplayUrl'))
            # The match info screen looks at each team's last five games.
            year = str(gid)[:4]
            season = landing.get('season') or f'{year}{int(year) + 1}'
            for side in ('homeTeam', 'awayTeam'):
                sched = site.json(f"api/club-schedule-season/{g[side]['abbrev']}/{season}").get('games', [])
                past = [x for x in sched if x.get('gameState') in FINISHED and x.get('gameType', 0) > 1
                        and x.get('gameDate', '9') <= landing.get('gameDate', day)]
                history.update(x['id'] for x in sorted(past, key=lambda x: x['gameDate'], reverse=True)[:5])
        if len(dates) >= args.days:
            break
    if not dates:
        raise SystemExit('No games could be downloaded; not publishing.\n' + '\n'.join(site.failed[:10]))

    for gid in history:
        plays = site.json(f'api/gamecenter/{gid}/play-by-play').get('plays', [])
        tracking.update(sprite(e['pptReplayUrl']) for e in plays if e.get('pptReplayUrl'))
    # Logos live in the repo's logos/ folder and are copied into _site by copytree above;
    # downloading them from the NHL on every build was what triggered HTTP 429.
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        list(pool.map(site.save, sorted(tracking)))
    open(os.path.join(args.out, 'js', 'config.js'), 'w').write(f"const BASE='data/',LATEST='{dates[0]}';\n")

    size = sum(os.path.getsize(os.path.join(d, f)) for d, _, files in os.walk(args.out) for f in files)
    print(f'{len(dates)} day(s): {", ".join(dates)}. {len(tracking)} tracking files. {size / 1e6:.0f} MB. {len(site.failed)} failed.')
    for line in site.failed[:20]:
        print('  ', line)

if __name__ == '__main__':
    main()
