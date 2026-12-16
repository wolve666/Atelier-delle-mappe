"""Prepara le immagini disegnate per l'Atelier.

Uso:  python3 strumenti/prepara_immagini.py tavola O3 tavola.png     (tavola del catalogo, la ritaglia da sola)
      python3 strumenti/prepara_immagini.py terreno prato originale.png
      python3 strumenti/prepara_immagini.py oggetto albero originale.png
Scrive in img/terreni/ o img/oggetti/ e aggiorna img/risorse.json.
Il catalogo delle tavole (griglia e nomi, in ordine riga per riga) è in strumenti/tavole.json.
"""
import json, sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

QUI = Path(__file__).resolve().parent
RADICE = QUI.parent / 'img'
MATERIALI_MURO = 'muro-'

def senza_cuciture(im, lato=1024):
    """Rende la texture ripetibile: sposta di metà e sfuma le giunture con l'originale."""
    im = im.convert('RGB').resize((lato, lato), Image.LANCZOS)
    spostata = ImageChops.offset(im, lato // 2, lato // 2)
    m = Image.new('L', (lato, lato)); px = m.load(); b = lato // 4
    for y in range(lato):
        dy = min(y, lato - 1 - y)
        for x in range(lato):
            d = min(dy, x, lato - 1 - x)
            px[x, y] = 255 if d >= b else int(255 * d / b)
    return Image.composite(im, spostata, m.filter(ImageFilter.GaussianBlur(max(2, lato // 128))))

def ritaglia(im, lato=512):
    """Toglie lo sfondo trasparente in eccesso e centra l'oggetto in un quadrato."""
    im = im.convert('RGBA'); box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if box: im = im.crop(box)
    q = max(im.size); tela = Image.new('RGBA', (q, q)); tela.paste(im, ((q - im.width) // 2, (q - im.height) // 2))
    return tela.resize((lato, lato), Image.LANCZOS) if q > lato else tela

def togli_sfondo(im, tolleranza=42):
    """Se l'immagine non ha trasparenza, toglie lo sfondo a tinta unita (bianco, magenta...) letto dai bordi."""
    im = im.convert('RGBA'); a = im.getchannel('A')
    if a.getextrema()[0] < 250: return im  # ha già la trasparenza
    w, h = im.size; px = im.load()
    bordo = [px[x, y][:3] for x in range(0, w, 7) for y in (0, h - 1)] + [px[x, y][:3] for y in range(0, h, 7) for x in (0, w - 1)]
    fondo = tuple(sorted(c[i] for c in bordo)[len(bordo) // 2] for i in range(3))
    alfa = Image.new('L', im.size); pa = alfa.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            d = abs(r - fondo[0]) + abs(g - fondo[1]) + abs(b - fondo[2])
            pa[x, y] = 0 if d < tolleranza else 255 if d > tolleranza * 2.5 else int(255 * (d - tolleranza) / (tolleranza * 1.5))
    im.putalpha(alfa.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.7)))
    return im

def macchie(alfa, scala, soglia=20):
    """Gruppi di pixel pieni connessi, calcolati su una copia rimpicciolita. Restituisce i riquadri."""
    w, h = alfa.size; piccola = alfa.resize((max(1, w // scala), max(1, h // scala)), Image.BILINEAR).point(lambda v: 255 if v > soglia else 0)
    W, H = piccola.size; p = piccola.load(); visto = set(); out = []
    for y0 in range(H):
        for x0 in range(W):
            if p[x0, y0] and (x0, y0) not in visto:
                coda = deque([(x0, y0)]); visto.add((x0, y0)); x1 = x2 = x0; y1 = y2 = y0; n = 0
                while coda:
                    x, y = coda.popleft(); n += 1
                    x1, x2, y1, y2 = min(x1, x), max(x2, x), min(y1, y), max(y2, y)
                    for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                        if 0 <= q[0] < W and 0 <= q[1] < H and p[q] and q not in visto: visto.add(q); coda.append(q)
                out.append((x1 * scala, y1 * scala, (x2 + 1) * scala, (y2 + 1) * scala, n))
    return out

def oggetti_da_tavola(im, colonne, righe, lato=512, soglia=20):
    """Divide la tavola nella griglia; un oggetto che sconfina appartiene alla cella del suo centro.
    soglia più alta = gli aloni tenui non uniscono due figure vicine (tavole di creature)."""
    im = togli_sfondo(im); w, h = im.size; cw, ch = w / colonne, h / righe
    celle = [[None] * colonne for _ in range(righe)]
    for x1, y1, x2, y2, n in macchie(im.getchannel('A'), 4, soglia):
        if n < 6: continue  # briciole
        c = min(colonne - 1, int((x1 + x2) / 2 // cw)); r = min(righe - 1, int((y1 + y2) / 2 // ch))
        b = celle[r][c]; celle[r][c] = (x1, y1, x2, y2) if not b else (min(b[0], x1), min(b[1], y1), max(b[2], x2), max(b[3], y2))
    pezzi = []
    for r in range(righe):
        for c in range(colonne):
            cella = (int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch))
            b = celle[r][c] or cella
            # tiene solo ciò che sta nel riquadro dell'oggetto, togliendo i pezzi delle celle vicine
            pezzo = Image.new('RGBA', im.size); pezzo.paste(im.crop(b), b[:2])
            for rr in range(righe):
                for cc in range(colonne):
                    o = celle[rr][cc]
                    if (rr, cc) != (r, c) and o: pezzo.paste((0, 0, 0, 0), o)
            pezzi.append(ritaglia(pezzo.crop(b), lato))
    return pezzi

def texture_da_tavola(im, colonne, righe, margine=.04):
    im = im.convert('RGB'); w, h = im.size; cw, ch = w / colonne, h / righe; out = []
    for r in range(righe):
        for c in range(colonne):
            m = int(min(cw, ch) * margine)
            pezzo = im.crop((int(c * cw) + m, int(r * ch) + m, int((c + 1) * cw) - m, int((r + 1) * ch) - m))
            q = min(pezzo.size); pezzo = pezzo.crop(((pezzo.width - q) // 2, (pezzo.height - q) // 2, (pezzo.width + q) // 2, (pezzo.height + q) // 2))
            out.append(senza_cuciture(pezzo, 512))
    return out

def carica_elenco():
    f = RADICE / 'risorse.json'
    e = json.loads(f.read_text()) if f.exists() else {}
    for k in ('terreni', 'oggetti', 'materiali'): e.setdefault(k, {})
    return e

def salva_elenco(e): (RADICE / 'risorse.json').write_text(json.dumps(e, indent=2, ensure_ascii=False) + '\n')

def salva_texture(e, nome, im):
    if nome.startswith(MATERIALI_MURO):
        rel = f'materiali/{nome[len(MATERIALI_MURO):]}.webp'; e['materiali'][nome[len(MATERIALI_MURO):]] = rel
    else:
        rel = f'terreni/{nome}.webp'; e['terreni'][nome] = rel
    (RADICE / rel).parent.mkdir(parents=True, exist_ok=True); im.save(RADICE / rel, 'WEBP', quality=86); return rel

def salva_oggetto(e, nome, im):
    varianti = e['oggetti'].setdefault(nome, [])
    rel = f'oggetti/{nome}-{len(varianti) + 1}.webp'
    (RADICE / 'oggetti').mkdir(parents=True, exist_ok=True); im.save(RADICE / rel, 'WEBP', quality=88)
    if rel not in varianti: varianti.append(rel)
    return rel

def main(tipo, nome, sorgente):
    e = carica_elenco(); im = Image.open(sorgente)
    if tipo == 'tavola':
        cat = json.loads((QUI / 'tavole.json').read_text())
        t = next((t for t in cat['tavole'] if t['codice'].lower() == nome.lower()), None)
        if not t: sys.exit(f'tavola {nome} non trovata in tavole.json')
        c, r = t['griglia']
        pezzi = texture_da_tavola(im, c, r) if t['tipo'] == 'texture' else oggetti_da_tavola(im, c, r)
        for v, p in zip(t['voci'], pezzi):
            print('scritto', salva_texture(e, v['nome'], p) if t['tipo'] == 'texture' else salva_oggetto(e, v['nome'], p))
    elif tipo == 'terreno':
        print('scritto', salva_texture(e, nome, senza_cuciture(im)))
    else:
        print('scritto', salva_oggetto(e, nome, ritaglia(togli_sfondo(im))))
    salva_elenco(e)

if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(*sys.argv[1:4])
