"""Prepara le immagini disegnate per l'Atelier.

Uso:  python3 strumenti/prepara_immagini.py terreno prato originale.png
      python3 strumenti/prepara_immagini.py oggetto albero originale.png
Scrive in img/terreni/ o img/oggetti/ e aggiorna img/risorse.json.
"""
import json, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

RADICE = Path(__file__).resolve().parent.parent / 'img'

def senza_cuciture(im, lato=1024):
    """Rende la texture ripetibile: sposta di metà e sfuma le giunture con l'originale."""
    im = im.convert('RGB').resize((lato, lato), Image.LANCZOS)
    spostata = ImageChops.offset(im, lato // 2, lato // 2)
    # maschera: 255 al centro (usa l'originale), 0 sui bordi (usa la versione spostata, che lì è continua)
    m = Image.new('L', (lato, lato))
    px = m.load(); b = lato // 4
    for y in range(lato):
        dy = min(y, lato - 1 - y)
        for x in range(lato):
            d = min(dy, x, lato - 1 - x)
            px[x, y] = 255 if d >= b else int(255 * d / b)
    return Image.composite(im, spostata, m.filter(ImageFilter.GaussianBlur(8)))

def ritaglia(im, lato=512):
    """Toglie lo sfondo trasparente in eccesso e centra l'oggetto in un quadrato."""
    im = im.convert('RGBA'); box = im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if box: im = im.crop(box)
    q = max(im.size); tela = Image.new('RGBA', (q, q)); tela.paste(im, ((q - im.width) // 2, (q - im.height) // 2))
    return tela.resize((lato, lato), Image.LANCZOS)

def main(tipo, nome, sorgente):
    elenco_f = RADICE / 'risorse.json'
    elenco = json.loads(elenco_f.read_text()) if elenco_f.exists() else {'terreni': {}, 'oggetti': {}}
    im = Image.open(sorgente)
    if tipo == 'terreno':
        rel = f'terreni/{nome}.webp'; (RADICE / 'terreni').mkdir(parents=True, exist_ok=True)
        senza_cuciture(im).save(RADICE / rel, 'WEBP', quality=86)
        elenco['terreni'][nome] = rel
    else:
        varianti = elenco['oggetti'].setdefault(nome, [])
        rel = f'oggetti/{nome}-{len(varianti) + 1}.webp'; (RADICE / 'oggetti').mkdir(parents=True, exist_ok=True)
        ritaglia(im).save(RADICE / rel, 'WEBP', quality=88)
        varianti.append(rel)
    elenco_f.write_text(json.dumps(elenco, indent=2, ensure_ascii=False) + '\n')
    print('scritto', rel)

if __name__ == '__main__':
    main(*sys.argv[1:4])
