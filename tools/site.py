"""Make the copy of the app that goes on GitHub Pages.

  python3 tools/site.py [address]        writes _site/

GitHub Pages serves files and runs no programs, so live classes need the address of a room server in public/config.json.
Without one, this copy tells people that live classes are not switched on, and everything else works.
"""
import gzip, html, json, os, re, shutil, subprocess, sys
from stamp import stamp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
OUT = ROOT + '_site/'
TITLE = 'Bodybase'
ABOUT = 'Learn anatomy on a 3D body: peel it from skin to skeleton, take illustrated courses, and play against friends.'

def address():
    if len(sys.argv) > 1:
        return sys.argv[1].rstrip('/') + '/'
    repo = os.environ.get('GITHUB_REPOSITORY')
    if not repo:
        try:
            url = subprocess.run(['git', '-C', ROOT, 'remote', 'get-url', 'origin'], capture_output=True, text=True, check=True).stdout.strip()
            repo = '/'.join(re.sub(r'\.git$', '', url).replace(':', '/').split('/')[-2:])
        except (OSError, subprocess.CalledProcessError):
            sys.exit('Which address will it have? Run: python3 tools/site.py https://example.com/')
    owner, name = repo.split('/')
    home = f'{owner.lower()}.github.io'
    return f'https://{home}/' if name.lower() == home else f'https://{home}/{name}/'

def main():
    at = address()
    shutil.rmtree(OUT, ignore_errors=True)
    shutil.copytree(ROOT + 'public', OUT, ignore=shutil.ignore_patterns('.*'))
    open(OUT + '.nojekyll', 'w').close()                     # serve every file as it is
    with open(OUT + 'models/atlas.json', encoding='utf-8') as f:
        atlas = json.load(f)
    for p in atlas['packs'].values():                        # Pages squeezes text on its way out but not 3D models, so squeeze those here
        with open(OUT + 'models/' + p['file'], 'rb') as f:
            small = gzip.compress(f.read(), 9, mtime=0)
        if len(small) < .96 * p['bytes']:
            p['z'] = {'file': p['file'].replace('.bin', '.z.bin'), 'bytes': len(small)}
            with open(OUT + 'models/' + p['z']['file'], 'wb') as f:
                f.write(small)
    with open(OUT + 'models/atlas.json', 'w', encoding='utf-8') as f:
        json.dump(atlas, f, separators=(',', ':'), ensure_ascii=False)
    with open(OUT + 'config.json', encoding='utf-8') as f:
        c = json.load(f)
    c['rooms'] = str(c.get('rooms') or '').strip() or 'none'
    with open(OUT + 'config.json', 'w', encoding='utf-8') as f:
        json.dump(c, f, indent=2)
    tags = [f'<link rel="canonical" href="{at}">']           # what a chat app shows when someone sends the link
    card = {'og:type': 'website', 'og:site_name': TITLE, 'og:title': f'{TITLE}: learn anatomy in 3D', 'og:description': ABOUT, 'og:url': at}
    if os.path.exists(ROOT + 'docs/preview.jpg'):
        shutil.copy(ROOT + 'docs/preview.jpg', OUT + 'preview.jpg')
        card.update({'og:image': at + 'preview.jpg', 'og:image:width': '1200', 'og:image:height': '630', 'og:image:alt': 'A 3D body, half skin and half muscle, beside the name Bodybase'})
        tags.append('<meta name="twitter:card" content="summary_large_image">')
    tags += [f'<meta property="{k}" content="{html.escape(v)}">' for k, v in card.items()]
    with open(OUT + 'index.html', encoding='utf-8') as f:
        page = f.read()
    with open(OUT + 'index.html', 'w', encoding='utf-8') as f:
        f.write(page.replace('</head>', '\n'.join(tags) + '\n</head>', 1))
    with open(OUT + '404.html', 'w', encoding='utf-8') as f:
        f.write(f'<!doctype html><meta charset="utf-8"><title>{TITLE}</title><meta http-equiv="refresh" content="0; url={at}"><p><a href="{at}">Open {TITLE}</a></p>\n')
    n = len(stamp(OUT))
    print(f'_site/ is ready for {at} ({n} files, live classes {"off" if c["rooms"] == "none" else "through " + c["rooms"]})')

main()
