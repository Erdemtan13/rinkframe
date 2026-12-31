#!/usr/bin/env python3
"""Turn Metrica Sports' sample matches into the small JSON files the site reads.
Usage: python tools/build_data.py [folder with the CSVs]   (downloads them if missing)"""
import csv, json, math, os, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://raw.githubusercontent.com/metrica-sports/sample-data/master/data/'
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'tools', 'raw')
W, H, FPS = 105, 68, 25

def fetch(game, kind):
    name = f'Sample_Game_{game}_{kind}.csv'
    path = os.path.join(SRC, name)
    if not os.path.exists(path):
        os.makedirs(SRC, exist_ok=True)
        print('downloading', name)
        urllib.request.urlretrieve(f'{BASE}Sample_Game_{game}/{name}', path)
    return path

def num(v):
    return None if v in ('', 'NaN') else float(v)

def tracking(game, team):
    """frame -> (period, ball, {player id: (x, y) in metres from the centre})"""
    rows = csv.reader(open(fetch(game, f'RawTrackingData_{team}_Team')))
    next(rows); next(rows); head = next(rows)
    cols = [(i, f"{team.lower()}_{h.replace('Player', '').strip()}") for i, h in enumerate(head) if h.startswith('Player')]
    ball = head.index('Ball')
    out = {}
    def xy(r, i):
        x, y = num(r[i]), num(r[i + 1])
        return None if x is None or y is None else ((x - .5) * W, (y - .5) * H)
    for r in rows:
        out[int(r[1])] = (int(r[0]), xy(r, ball), {p: q for i, p in cols if (q := xy(r, i))})
    return out

def build(game):
    home, away = tracking(game, 'Home'), tracking(game, 'Away')
    frames = {f: (p, b, {**pl, **away[f][2]}) for f, (p, b, pl) in home.items()}
    events = list(csv.DictReader(open(fetch(game, 'RawEventsData'))))
    pid = lambda team, name: f"{team.lower()}_{name.replace('Player', '').strip()}" if name else None
    ids = sorted({i for _, _, pl in frames.values() for i in pl}, key=lambda i: (i.split('_')[0], int(i.split('_')[1])))

    # Each team's keeper is whoever stands furthest from halfway; that also gives the attacking direction.
    keeper, direction = {}, {}
    for period in (1, 2):
        for team in ('home', 'away'):
            mean = {}
            for f in list(frames)[::25]:
                p, _, pl = frames[f]
                if p == period:
                    for i, (x, _) in pl.items():
                        if i.startswith(team): mean.setdefault(i, []).append(x)
            avg = {i: sum(v) / len(v) for i, v in mean.items() if len(v) > 600}
            k = max(avg, key=lambda i: abs(avg[i]))
            keeper[team, period] = k
            direction[team, period] = 1 if avg[k] < 0 else -1

    # Whole-match numbers, turned so every team attacks to the right.
    players = {i: {'id': i, 'team': i.split('_')[0], 'num': int(i.split('_')[1]), 'keeper': i in keeper.values(),
                   'heat': {}, 'sum': [0, 0, 0], 'dist': 0, 'top': 0, 'shots': [], 'goals': 0, 'passes': 0} for i in ids}
    last, recent = {}, {}
    for n, f in enumerate(sorted(frames)):
        if n % 5: continue  # five times a second
        period, _, pl = frames[f]
        for i, (x, y) in pl.items():
            d = direction[i.split('_')[0], period]
            s, nx, ny = players[i], x * d, y * d
            key = f'{int((nx + W / 2) // 3)},{int((ny + H / 2) // 3)}'
            s['heat'][key] = s['heat'].get(key, 0) + 1
            s['sum'][0] += nx; s['sum'][1] += ny; s['sum'][2] += 1
            if i in last and f - last[i][0] == 5:
                step = math.dist((x, y), last[i][1])
                if step < 2.4:  # bigger jumps are tracking glitches or half time
                    s['dist'] += step
                    v = recent.setdefault(i, []); v.append(step); del v[:-5]
                    if len(v) == 5: s['top'] = max(s['top'], sum(v))  # metres in one second
                else: recent.pop(i, None)
            last[i] = (f, (x, y))

    score = {'home': 0, 'away': 0}
    clips = []
    for e in events:
        team, kind, sub = e['Team'].lower(), e['Type'], e['Subtype']
        who = pid(team, e['From'])
        start, end = int(e['Start Frame']), int(e['End Frame'])
        period = int(e['Period'])
        if kind == 'PASS' and who in players: players[who]['passes'] += 1
        if kind != 'SHOT' or who not in players: continue
        outcome = 'goal' if sub.endswith('-GOAL') and 'ON TARGET' in sub else 'save' if 'SAVED' in sub else 'miss'
        d = direction[team, period]
        sx, sy = (num(e['Start X']) - .5) * W, (num(e['Start Y']) - .5) * H
        players[who]['shots'].append([round(sx * d, 1), round(sy * d, 1), outcome])
        if outcome == 'goal': score[team] += 1; players[who]['goals'] += 1
        if outcome == 'miss': continue
        other = 'away' if team == 'home' else 'home'
        span = [f for f in range(start - 9 * FPS, end + 3 * FPS, 2) if f in frames and frames[f][0] == period]
        used = [i for i in ids if any(i in frames[f][2] for f in span)]
        cm = lambda q: [None, None] if q is None else [round(q[0] * 100), round(q[1] * 100)]
        at = lambda f: min(range(len(span)), key=lambda k: abs(span[k] - f))
        passes = [[at(int(p['Start Frame'])), at(int(p['End Frame'])), pid(p['Team'], p['From']), pid(p['Team'], p['To'])]
                  for p in events if p['Type'] == 'PASS' and p['To'] and span[0] <= int(p['Start Frame']) < start]
        clips.append({'type': outcome, 'team': team, 'shooter': who, 'keeper': keeper[other, period], 'period': period,
                      'minute': int(float(e['Start Time [s]']) // 60) + 1, 'score': [score['home'], score['away']],
                      'r': at(start), 'c': at(end), 'dir': d, 'dt': 2 / FPS, 'ids': used, 'passes': passes,
                      'f': [cm(frames[f][1]) + [v for i in used for v in cm(frames[f][2].get(i))] for f in span]})

    for s in players.values():
        x, y, n = s.pop('sum')
        s['avg'] = [round(x / n, 1), round(y / n, 1)]
        s['minutes'] = round(n / 5 / 60)
        s['dist'] = round(s['dist'] / 1000, 2)
        s['top'] = round(s['top'] * 3.6, 1)
    match = {'id': game, 'score': score, 'players': list(players.values()), 'clips': clips}
    out = os.path.join(ROOT, 'data', f'match{game}.json')
    json.dump(match, open(out, 'w'), separators=(',', ':'))
    print(out, score, len(clips), 'clips', os.path.getsize(out) // 1024, 'KB')
    return {'id': game, 'score': score}

matches = [build(g) for g in (1, 2)]
json.dump(matches, open(os.path.join(ROOT, 'data', 'matches.json'), 'w'))
