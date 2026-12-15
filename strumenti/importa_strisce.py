#!/usr/bin/env python3
"""Importa le tavole dei muretti e delle staccionate (W1-W3, F1-F3), delle siepi (H1-H2), delle ringhiere (RG1-RG3) e le loro varianti.

Uso:  python3 strumenti/importa_strisce.py cartella_o_file ...

- W1, W2, W3, F1, F2: 4 strisce orizzontali una sotto l'altra -> img/muretti/<tipo>.webp e img/staccionate/<tipo>.webp
- F3: griglia 4x2 di paletti visti dall'alto -> img/paletti/<tipo>.webp
- GW1, GW2: pareti di grotta (cima = roccia, fondo = piede) -> img/pareti/<tipo>.webp
- RG1, RG2: strisce delle ringhiere -> img/ringhiere/<tipo>.webp; RG3: pilastrini 4x2 -> img/pilastrini/<tipo>.webp
- W1_bis.png ecc.: seconde versioni, salvate come <tipo>-2 (poi -3...): l'app sceglie a caso fra le versioni,
  diversa per ogni tracciato. Per una tavola _bis con le strisce in un ordine diverso, scrivere l'ordine in VARIANTI.
I nomi dei tipi sono quelli di js/strati.js (TIPI_MURETTO, TIPI_STACCIONATA).
"""
import json, re, sys
from pathlib import Path
from PIL import Image

RADICE = Path(__file__).resolve().parent.parent / 'img'
STRISCE = {
    'W1': ('muretti', ['secco', 'pietra', 'rovina', 'roccia']),
    'W2': ('muretti', ['conci', 'mattoni', 'marmo', 'ghiaccio']),
    'W3': ('muretti', ['edera', 'arenaria', 'basalto', 'neve']),
    'F1': ('staccionate', ['rustica', 'bianca', 'vimini', 'canne']),
    'F2': ('staccionate', ['ferro', 'corda', 'pali', 'croce']),
    'H1': ('siepi', ['bosso', 'selvatica', 'rovi', 'fiorita']),
    'H2': ('siepi', ['spine', 'alloro', 'autunno', 'neve']),
    'RG1': ('ringhiere', ['ferro', 'volute', 'colonnine', 'corrimano']),
    'RG2': ('ringhiere', ['balaustra', 'marmo', 'elfica', 'nanica']),
    'GW1': ('pareti', ['umida', 'calcarea', 'lava', 'ghiaccio']),
    'GW2': ('pareti', ['cristalli', 'funghi', 'ossa', 'miniera']),
}
PALETTI = ('F3', ['rustica', 'bianca', 'vimini', 'canne', 'ferro', 'corda', 'croce', 'pietra'])
PILASTRINI = ('RG3', ['ferro', 'volute', 'colonnine', 'corrimano', 'balaustra', 'marmo', 'elfica', 'nanica'])
# Tavole bis uscite con strisce diverse da quelle chieste (dall'alto in basso)
VARIANTI = {'F1_BIS': ['bianca', 'bianca', 'canne', 'canne']}
NOME = re.compile(r'^([WFH]\d+|RG\d+|GW\d+)(_bis|_\d+)?\.(png|webp|jpe?g)$', re.I)


def fasce(im, n):
    """Le n fasce orizzontali piene dell'immagine (righe con abbastanza pixel non trasparenti)."""
    a = im.getchannel('A'); W, H = a.size
    px = a.load()
    piena = [sum(1 for x in range(0, W, 4) if px[x, y] > 40) > W / 4 * .3 for y in range(H)]
    corse, y = [], 0
    while y < H:
        if piena[y]:
            y0 = y
            while y < H and piena[y]: y += 1
            corse.append((y0, y))
        else: y += 1
    corse = sorted(sorted(corse, key=lambda c: c[1] - c[0], reverse=True)[:n])
    out = []
    for y0, y1 in corse:
        # allarga fino ai pixel tenui (bordi irregolari) ma non oltre metà dello spazio vuoto
        while y0 > 0 and any(px[x, y0 - 1] > 8 for x in range(0, W, 3)): y0 -= 1
        while y1 < H and any(px[x, y1] > 8 for x in range(0, W, 3)): y1 += 1
        out.append(im.crop((0, y0, W, y1)))
    return out


def celle(im, c, r):
    W, H = im.size; out = []
    for j in range(r):
        for i in range(c):
            p = im.crop((W * i // c, H * j // r, W * (i + 1) // c, H * (j + 1) // r))
            box = p.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
            p = p.crop(box) if box else p
            q = max(p.size); t = Image.new('RGBA', (q, q)); t.paste(p, ((q - p.width) // 2, (q - p.height) // 2))
            out.append(t.resize((256, 256), Image.LANCZOS) if q > 256 else t)
    return out


def salva(e, gruppo, tipo, im, variante):
    k = tipo
    if variante:
        n = 2
        while f'{tipo}-{n}' in e.get(gruppo, {}): n += 1
        k = f'{tipo}-{n}'
    rel = f'{gruppo}/{k}.webp'
    (RADICE / gruppo).mkdir(parents=True, exist_ok=True)
    im.save(RADICE / rel, 'WEBP', quality=88)
    e.setdefault(gruppo, {})[k] = rel
    return rel


def importa(f, e):
    m = NOME.match(f.name)
    if not m: return f'salto {f.name}'
    cod, bis = m.group(1).upper(), bool(m.group(2))
    im = Image.open(f).convert('RGBA')
    if cod == PALETTI[0]:
        return [salva(e, 'paletti', t, p, bis) for t, p in zip(PALETTI[1], celle(im, 4, 2))]
    if cod == PILASTRINI[0]:
        return [salva(e, 'pilastrini', t, p, bis) for t, p in zip(PILASTRINI[1], celle(im, 4, 2))]
    if cod not in STRISCE: return f'salto {f.name}: tavola sconosciuta'
    gruppo, tipi = STRISCE[cod]
    tipi = VARIANTI.get(f.stem.upper(), tipi)
    return [salva(e, gruppo, t, p, bis) for t, p in zip(tipi, fasce(im, len(tipi)))]


if __name__ == '__main__':
    e = json.loads((RADICE / 'risorse.json').read_text())
    file = []
    for a in sys.argv[1:]:
        p = Path(a); file += sorted(p.iterdir()) if p.is_dir() else [p]
    # prima le tavole principali, poi le varianti
    for f in sorted(file, key=lambda f: ('_' in f.stem, f.name)):
        print(f.name, importa(f, e))
    (RADICE / 'risorse.json').write_text(json.dumps(e, indent=2, ensure_ascii=False) + "\n")
