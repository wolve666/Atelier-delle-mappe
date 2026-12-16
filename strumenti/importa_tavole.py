#!/usr/bin/env python3
"""Importa da sole le tavole dipinte che arrivano: le ritaglia e le mette nel catalogo dell'Atelier.

Uso:  python3 strumenti/importa_tavole.py [--togli] [cartella ...]   (di solito: arrivi/; --togli cancella i file importati)
      python3 strumenti/importa_tavole.py --info                (solo: riscrive le informazioni in risorse.json)

Ogni file si chiama col codice della tavola (R1.png, B7.png, D42.png, anche .jpg/.webp).
- R… terreni, B… cime dei muri (materiali), D… oggetti, porte, finestre e tetti: tutti in strumenti/tavole.json.
- Tavole con "tipo": "creature" (VM/VG/VE… le creature di Vecna): ogni figura va in img/creature/<nome>.webp
  e nel cassetto delle pedine; taglia e scheda le dà js/schede-creature.js. Rifatta: l'immagine nuova sovrascrive.
- Rifare una tavola: risalvarla con lo stesso nome; la nuova prende il posto della vecchia.
- D42_bis.png (o D42-2.png): stessi oggetti, aggiunti come varianti.
- Tavole con "sostituisce": true (es. K1-K5, tappeti in alta risoluzione): le loro immagini prendono il posto
  di quelle vecchie degli stessi oggetti, anche se venivano da un'altra tavola. "lato" = misura massima del ritaglio.
- "tolti" in tavole.json: oggetti tolti dall'Atelier; le loro celle si saltano sempre.
- Tavole con "sul_posto": true (V1… oggetti rifatti dall'alto): ogni voce ha "variante" (1 = prima immagine dell'oggetto)
  e la sua immagine nuova sovrascrive SOLO quel file; le altre varianti e l'ordine restano, le mappe si aggiornano da sole.
Scrive le immagini in img/terreni, img/materiali, img/oggetti e aggiorna img/risorse.json,
compresa la parte "info" (famiglia, misura, id dei terreni, colore dei materiali) che l'app legge per
mostrare le voci nuove nei menu senza toccare il codice. Le tavole già importate sono in strumenti/importate.json.
A ogni file caricato nella cartella arrivi/ su main, GitHub lo fa da solo (.github/workflows/arrivi.yml).
"""
import hashlib, json, re, sys
from pathlib import Path
from PIL import Image

QUI = Path(__file__).resolve().parent
sys.path.insert(0, str(QUI))
import prepara_immagini as P

RADICE = QUI.parent
REGISTRO = QUI / 'importate.json'
NOME = re.compile(r'^([A-Za-z]+\d+)(?:[_\- ](?:bis|\d+))?\.(png|jpe?g|webp)$', re.I)
# Tavole di prima (senza "famiglia" nel catalogo): famiglia e misura nel cassetto
FAMIGLIA_VECCHIA = {
    'N1': 'natura', 'N2': 'natura', 'N3': 'natura', 'O1': 'natura', 'O2': 'natura', 'A4': 'natura',
    'O3': 'interni', 'O4': 'interni', 'O5': 'interni', 'O6': 'interni', 'O8': 'interni', 'O9': 'interni', 'O11': 'interni',
    'A1': 'strutture', 'A2': 'strutture', 'A3': 'strutture', 'S1': 'strutture', 'S2': 'strutture',
    'S3': 'luoghi', 'S4': 'luoghi', 'S5': 'luoghi', 'S6': 'luoghi', 'S7': 'luoghi',
    'O7': 'luci', 'O10': 'tesori', 'O12': 'tesori', 'O13': 'decori',
}
DIM_VECCHIA = {'N1': 2, 'N2': 1.8, 'N3': 1, 'O1': .3, 'O2': .4, 'A3': .5, 'A4': 1.2, 'S1': 2, 'S2': 2.2, 'S3': 2, 'S4': 2, 'S5': 1, 'S6': 2.5, 'S7': 1, 'O5': 2, 'O13': .9}
APERTURA_VECCHIA = {
    'porta': 'porta', 'porta-ferro': 'porta', 'porta-rotta': 'porta', 'tenda-porta': 'porta', 'porta-cella': 'porta',
    'porta-doppia': 'doppia', 'saracinesca': 'cancello', 'cancello': 'cancello', 'cancello-ferro': 'cancello', 'arco': 'arco', 'porta-segreta': 'segreta',
    'finestra': 'finestra', 'finestra-sbarre': 'finestra', 'feritoia': 'finestra', 'vetrata': 'finestra', 'finestra-rotta': 'finestra',
}


def catalogo():
    return {t['codice'].upper(): t for t in json.loads((QUI / 'tavole.json').read_text())['tavole']}


def tolti():
    """Oggetti tolti dall'Atelier (segnati con la X da FEDERICO): non si importano più, da nessuna tavola."""
    return set(json.loads((QUI / 'tavole.json').read_text()).get('tolti', []))


def info_oggetto(t, v):
    i = {'famiglia': t.get('famiglia') or FAMIGLIA_VECCHIA.get(t['codice'], 'decori'),
         'dim': t.get('dim') or DIM_VECCHIA.get(t['codice']) or (.8 if t['codice'].startswith('O') else 1)}
    ap = v.get('apertura') or APERTURA_VECCHIA.get(v['nome'])
    if ap: i['apertura'] = ap
    return i


def info_terreno(t, v):
    i = {'id': v['id'], 'ordine': v['ordine'], 'famiglia': t.get('famiglia', 'natura')}
    for k in ('netto', 'difficile', 'blocca'):
        if v.get(k): i[k] = True
    return i


def colore_medio(im):
    r, g, b = im.convert('RGB').resize((1, 1), Image.LANCZOS).getpixel((0, 0))
    return f'#{r:02x}{g:02x}{b:02x}'


def sezione(t):
    """Sezione del cassetto: il nome della tavola dopo i due punti ("Casa: sedie e sgabelli" -> "Sedie e sgabelli")."""
    g = (t.get('gruppo') or '').split(':', 1)[-1].strip()
    g = re.sub(r'\s*\(.*?\)\s*$', '', g)
    return g[:1].upper() + g[1:] if g else ''


def scrivi_info(e, cat):
    """Informazioni per l'app: per ogni voce che ha già un'immagine. Il primo catalogo che la nomina vince."""
    info = e.setdefault('info', {})
    for k in ('terreni', 'materiali', 'oggetti'): info.setdefault(k, {})
    visti = set(); via = tolti()
    for n in via: info['oggetti'].pop(n, None)
    for t in cat.values():
        for v in t['voci']:
            n = v['nome']
            if n in via: continue
            if t['tipo'] == 'oggetti':
                if n in e['oggetti'] and n not in info['oggetti']: info['oggetti'][n] = info_oggetto(t, v)
                # sezione e tavola (per raggruppare nel cassetto): sempre quelle del primo catalogo che la nomina
                if n in info['oggetti'] and n not in visti:
                    visti.add(n); info['oggetti'][n]['gruppo'] = sezione(t); info['oggetti'][n]['tavola'] = t['codice']
            elif t.get('terreno'):
                if n in e['terreni']: info['terreni'][n] = {**info_terreno(t, v), 'gruppo': sezione(t)}
            elif n.startswith(P.MATERIALI_MURO) and t.get('famiglia'):
                m = n[len(P.MATERIALI_MURO):]
                if m in e['materiali']:
                    vecchio = info['materiali'].get(m, {})
                    info['materiali'][m] = {'famiglia': t['famiglia'], 'colore': vecchio.get('colore', '#8d857b'), 'gruppo': sezione(t)}


def salva_variante(e, nome, im):
    """Come prepara_immagini.salva_oggetto, ma sceglie un numero libero (le varianti di una tavola rifatta si tolgono)."""
    varianti = e['oggetti'].setdefault(nome, [])
    n = 1
    while f'oggetti/{nome}-{n}.webp' in varianti or (P.RADICE / f'oggetti/{nome}-{n}.webp').exists(): n += 1
    rel = f'oggetti/{nome}-{n}.webp'
    (P.RADICE / 'oggetti').mkdir(parents=True, exist_ok=True); im.save(P.RADICE / rel, 'WEBP', quality=88)
    varianti.append(rel); return rel


def salva_sul_posto(e, nome, variante, im):
    """Sovrascrive l'immagine numero `variante` dell'oggetto (stesso file, stesso posto nell'elenco)."""
    lista = e['oggetti'].get(nome, [])
    if not 1 <= variante <= len(lista): return salva_variante(e, nome, im)
    rel = lista[variante - 1]
    (P.RADICE / rel).parent.mkdir(parents=True, exist_ok=True); im.save(P.RADICE / rel, 'WEBP', quality=88)
    return rel


def salva_creatura(e, nome, im):
    """Pedina: quadrato 512 in img/creature; nome-2 (da VM1_bis) finisce come variante nello stesso tasto."""
    crea = e.setdefault('creature', {}); rel = f'creature/{nome}.webp'
    (P.RADICE / 'creature').mkdir(parents=True, exist_ok=True); im.save(P.RADICE / rel, 'WEBP', quality=86)
    crea[nome] = rel; return rel


def togli_vecchie(e, scritti):
    for rel in scritti:
        if not rel.startswith('oggetti/'): continue  # terreni e materiali si sovrascrivono da soli
        for k, l in list(e['oggetti'].items()):
            if rel in l:
                l.remove(rel)
                if not l: del e['oggetti'][k]
        (P.RADICE / rel).unlink(missing_ok=True)


def importa(file, cat, e, reg):
    m = NOME.match(file.name)
    if not m: return f'salto {file.name}: il nome non è un codice di tavola'
    cod = m.group(1).upper(); t = cat.get(cod)
    if not t: return f'salto {file.name}: {cod} non è in tavole.json'
    impronta = hashlib.sha256(file.read_bytes()).hexdigest()[:16]
    chiave = file.stem.upper().replace('-', '_').replace(' ', '_')
    gia = reg.get(chiave)
    if gia and gia['impronta'] == impronta: return f'{file.name}: già importata'
    if gia and chiave == cod and not t.get('sul_posto'): togli_vecchie(e, gia['scritti'])  # stessa tavola rifatta: prende il posto della vecchia
    c, r = t['griglia']; im = Image.open(file)
    pezzi = P.texture_da_tavola(im, c, r) if t['tipo'] == 'texture' else P.oggetti_da_tavola(im, c, r, t.get('lato', 512), 110 if t['tipo'] == 'creature' else 20)
    if t.get('sostituisce') and t['tipo'] != 'texture' and chiave == cod:
        # versione migliore degli stessi oggetti: le immagini vecchie (anche di altre tavole) se ne vanno
        togli_vecchie(e, [rel for v in t['voci'] for rel in list(e['oggetti'].get(v['nome'], []))])
    scritti = []; via = tolti()
    for v, p in zip(t['voci'], pezzi):
        if v['nome'] in via: continue
        if t['tipo'] == 'texture':
            scritti.append(P.salva_texture(e, v['nome'], p))
            if v['nome'].startswith(P.MATERIALI_MURO):
                mat = v['nome'][len(P.MATERIALI_MURO):]
                e.setdefault('info', {}).setdefault('materiali', {})[mat] = {'famiglia': t.get('famiglia', 'pietra'), 'colore': colore_medio(p)}
        elif t['tipo'] == 'creature':
            scritti.append(salva_creatura(e, v['nome'] if chiave == cod else v['nome'] + '-2', p))  # VM1_bis: seconda versione
        elif t.get('sul_posto') and chiave == cod:
            scritti.append(salva_sul_posto(e, v['nome'], v.get('variante', 1), p))
        else:
            scritti.append(salva_variante(e, v['nome'], p))
    reg[chiave] = {'impronta': impronta, 'scritti': scritti}
    return f'{file.name}: {len(scritti)} immagini'


def main(argv):
    togli = '--togli' in argv; argv = [a for a in argv if a != '--togli']
    cat = catalogo(); e = P.carica_elenco()
    reg = json.loads(REGISTRO.read_text()) if REGISTRO.exists() else {}
    file = []
    for a in argv or ['arrivi']:
        p = Path(a)
        if not p.exists(): continue
        file += sorted(x for x in (p.iterdir() if p.is_dir() else [p]) if x.is_file() and not x.name.startswith('.'))
    for f in file:
        esito = importa(f, cat, e, reg); print(esito, flush=True)
        if togli and not esito.startswith('salto'): f.unlink()
    scrivi_info(e, cat)
    P.salva_elenco(e)
    REGISTRO.write_text(json.dumps(reg, indent=1, ensure_ascii=False) + '\n')


if __name__ == '__main__':
    if sys.argv[1:] == ['--info']:
        e = P.carica_elenco(); scrivi_info(e, catalogo()); P.salva_elenco(e)
    else:
        main(sys.argv[1:])
