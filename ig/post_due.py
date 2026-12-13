# Publishes every item in ig/sched.json whose Israel time "at" has passed. Run by .github/workflows/ig-post.yml.
import json, os, time, datetime, urllib.request, urllib.parse, pathlib, zoneinfo
D = pathlib.Path(__file__).parent
IG, TOK = os.environ['IG_ID'], os.environ['IG_TOKEN']
API = 'https://graph.facebook.com/v24.0'
REL = 'https://github.com/Benlenderman/apex-render/releases/download/ig-trial/'
def call(path, data=None):
    body = urllib.parse.urlencode({**(data or {}), 'access_token': TOK}).encode() if data else None
    url = f'{API}/{path}' + ('' if data else ('&' if '?' in path else '?') + 'access_token=' + TOK)
    return json.load(urllib.request.urlopen(url, body))
q = json.loads((D / 'sched.json').read_text())
now = datetime.datetime.now(zoneinfo.ZoneInfo('Asia/Jerusalem')).strftime('%Y-%m-%dT%H:%M')
for x in q:
    if x.get('published') or x['at'] > now: continue
    c = call(f'{IG}/media', {'media_type': 'REELS', 'video_url': REL + x['file'], 'caption': x['caption']})['id']
    for _ in range(40):
        s = call(f'{c}?fields=status_code')['status_code']
        if s in ('FINISHED', 'ERROR'): break
        time.sleep(15)
    if s != 'FINISHED': print(now, 'FAILED', x['file'], s); continue
    x['published'] = call(f'{IG}/media_publish', {'creation_id': c})['id']
    (D / 'sched.json').write_text(json.dumps(q, indent=1))  # saved per item so a later failure can't cause a repost
    print(now, 'OK', x['file'], x['published'])
