"""Give every file of the app a fingerprint, so a phone that keeps a copy fetches only what changed.

  python3 tools/stamp.py [folder]        folder is public/ unless you name another

tools/content.py and tools/site.py run this for you. Run it yourself after changing anything else in public/.
"""
import hashlib, json, os, re, sys

SKIP = {'sw.js', 'config.json', '404.html', 'preview.jpg'}

def mark(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()[:16]

def stamp(root):
    root = os.path.join(root, '')
    atlas = root + 'models/atlas.json'                       # the list of 3D models carries their fingerprints too
    with open(atlas, encoding='utf-8') as f:
        a = json.load(f)
    same = {}
    for p in a['packs'].values():
        p['h'] = mark(root + 'models/' + p['file'])
        if p.get('z'):                                       # the squeezed copy goes by the model inside it, so a different zip program does not look like a new model
            p['z']['h'] = same['models/' + p['z']['file']] = p['h']
    with open(atlas, 'w', encoding='utf-8') as f:
        json.dump(a, f, separators=(',', ':'), ensure_ascii=False)
    files = {}
    for here, dirs, names in os.walk(root):
        dirs[:] = sorted(d for d in dirs if d[0] != '.')
        for n in sorted(names):
            path = os.path.relpath(os.path.join(here, n), root).replace(os.sep, '/')
            if n[0] != '.' and path not in SKIP:
                files[path] = same.get(path) or mark(os.path.join(here, n))
    with open(root + 'sw.js', encoding='utf-8') as f:
        s = f.read()
    s, n = re.subn(r'^const FILES = .*;$', lambda m: 'const FILES = ' + json.dumps(files, separators=(',', ':'), sort_keys=True) + ';', s, count=1, flags=re.M)
    assert n == 1, 'sw.js has no FILES line'
    with open(root + 'sw.js', 'w', encoding='utf-8') as f:
        f.write(s)
    return files

if __name__ == '__main__':
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    print(len(stamp(sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'public'))), 'files fingerprinted')
