"""Download free-licensed player portraits from Wikimedia Commons (found through Wikipedia) with photographer and licence.
Usage: python fetch_photos.py data/raw/espn.json data/raw/img
Crests and the competition logo: https://a.espncdn.com/i/teamlogos/soccer/500/{359,86}.png and .../leaguelogos/soccer/500-dark/2.png
"""
import os, json, urllib.request, urllib.error, urllib.parse, sys, re, time
UA = {'User-Agent': 'match-analysis-builder/1.0 (portfolio project)'}
def raw(url):
    for k in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read()
        except urllib.error.HTTPError as e:
            if e.code != 429: raise
            time.sleep(5 * (k + 1))
    raise RuntimeError('429 x6')
def get(url): return json.loads(raw(url))
d = json.load(open(sys.argv[1])); outdir = sys.argv[2]
res = json.load(open(f'{outdir}/credits.json')) if os.path.exists(f'{outdir}/credits.json') else {}
for r in d['rosters']:
    team = r['team']['displayName']
    for a in r['roster']:
        name = a['athlete']['displayName']; pid = a['athlete']['id']
        if pid in res: continue
        q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'generator': 'search', 'gsrsearch': f'{name} footballer', 'gsrlimit': 3,
                                    'prop': 'pageimages|description', 'piprop': 'thumbnail|name', 'pithumbsize': 320, 'pilicense': 'free'})
        try: pages = sorted(get('https://en.wikipedia.org/w/api.php?' + q).get('query', {}).get('pages', {}).values(), key=lambda p: p['index'])
        except Exception as e: print('ERR', name, e); continue
        time.sleep(1)
        pick = next((p for p in pages if 'thumbnail' in p and 'football' in (p.get('description') or '').lower()), None)
        if not pick: print('none', name, [p['title'] for p in pages]); continue
        fn = pick['pageimage']
        meta = get('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'titles': 'File:' + fn, 'prop': 'imageinfo', 'iiprop': 'extmetadata'}))
        em = next(iter(meta['query']['pages'].values())).get('imageinfo', [{}])[0].get('extmetadata', {})
        artist = re.sub('<[^>]+>', '', em.get('Artist', {}).get('value', '')).strip()
        lic = em.get('LicenseShortName', {}).get('value', '')
        img = raw(pick['thumbnail']['source'])
        open(f'{outdir}/w{pid}.jpg', 'wb').write(img)
        res[pid] = {'name': name, 'page': pick['title'], 'file': fn, 'artist': artist[:80], 'license': lic}
        json.dump(res, open(f'{outdir}/credits.json', 'w'), ensure_ascii=False, indent=1)
        print('ok', name, '->', pick['title'], '|', lic, '|', artist[:40]); time.sleep(2.5)

