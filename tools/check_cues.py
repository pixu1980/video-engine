"""Controlla i cue di scenes.js su words.json (stessa normalizzazione di runtime.js).
Per ogni scena verifica che la cue d'inizio esista e che le cue interne cadano dentro la scena.
Va bene per scenes.js scritti nella forma { id: '...', start: ... } (come quelli generati da new_project.py).
Uso: python -I tools/controlla_cue.py videos/<progetto>"""
import json, re, sys, unicodedata

d = sys.argv[1]
src = open(d + '/scenes.js', encoding='utf-8').read()
W = json.load(open(d + '/words.json', encoding='utf-8'))['words']


def norm(s):
    s = unicodedata.normalize('NFD', str(s).lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '', s)


WN = [norm(w['w']) for w in W]


def cue(p, n=1):
    t = [x for x in map(norm, p.split()) if x]
    f = 0
    for i in range(len(W) - len(t) + 1):
        if WN[i:i + len(t)] == t:
            f += 1
            if f == n:
                return W[i]['s']
    return None


STR = r"'@((?:[^'\\]|\\.)*)'"
unesc = lambda s: s.replace("\\'", "'")
fine = src.find('overlays:')
body = src[src.index('scenes: ['):fine if fine >= 0 else len(src)]
parts = re.split(r"\{ id: '([^']+)', start: ", body)[1:]
scenes = []
for i in range(0, len(parts), 2):
    sid, rest = parts[i], parts[i + 1]
    m = re.match(r"(0|" + STR + ")", rest)
    st = 0.0 if m.group(1) == '0' else cue(unesc(m.group(2)))
    tail = rest[m.end():]
    inner = [(unesc(x), 1) for x in re.findall(STR, tail)]
    inner += [(unesc(a), int(b)) for a, b in re.findall(r"\{ cue: '((?:[^'\\]|\\.)*)', n: (\d+) \}", tail)]
    scenes.append((sid, m.group(2), st, inner))

err = 0
for k, (sid, sc, st, inner) in enumerate(scenes):
    if st is None:
        print('START NON TROVATO', sid, sc); err += 1; continue
    nxt = scenes[k + 1][2] if k + 1 < len(scenes) else None
    end = nxt if nxt is not None else 1e9
    if end <= st:
        print('ORDINE', sid, st, nxt); err += 1
    for p, n in inner:
        t = cue(p, n)
        if t is None:
            print('NON TROVATO', sid, repr(p), n); err += 1
        elif not (st <= t < end):
            print('FUORI SCENA', sid, repr(p), n, round(t, 2), 'scena', round(st, 2), '-', round(end, 2)); err += 1
print(len(scenes), 'scene,', err, 'errori')
