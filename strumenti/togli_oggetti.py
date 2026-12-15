#!/usr/bin/env python3
"""Toglie oggetti dall'Atelier per sempre (Regolazioni → Eliminati → "Togli per sempre", FEDERICO 15/12).

Uso:  python3 strumenti/togli_oggetti.py chiave1 chiave2 ...
      python3 strumenti/togli_oggetti.py --da-testo   (legge da $TESTO il blocco ```elimina ... ``` di una segnalazione GitHub)

- aggiunge le chiavi alla lista "tolti" di strumenti/tavole.json (l'import non le rimette più, da nessuna tavola);
- cancella le loro immagini in img/ e le voci in img/risorse.json (oggetti e info.oggetti).
Gli oggetti già posati nelle mappe restano come segnaposto tratteggiato, da cancellare a mano.
Lo lancia GitHub da solo quando FEDERICO apre la segnalazione (.github/workflows/elimina.yml).
"""
import json, os, re, sys
from pathlib import Path

QUI = Path(__file__).resolve().parent
RADICE = QUI.parent
CHIAVE = re.compile(r'^[a-z0-9][a-z0-9-]{0,80}$')


def da_testo(t):
    m = re.search(r'```elimina\s*\n(.*?)```', t or '', re.S)
    return [r.strip() for r in m.group(1).splitlines() if r.strip()] if m else []


def togli(chiavi):
    chiavi = [k for k in dict.fromkeys(chiavi) if CHIAVE.match(k)]
    cat_p = QUI / 'tavole.json'; cat = json.loads(cat_p.read_text())
    ris_p = RADICE / 'img' / 'risorse.json'; ris = json.loads(ris_p.read_text())
    tolti = cat.setdefault('tolti', []); fatti = []
    for k in chiavi:
        trovato = k in ris.get('oggetti', {}) or k in ris.get('info', {}).get('oggetti', {})
        file = ris.get('oggetti', {}).pop(k, [])
        for f in (file if isinstance(file, list) else [file]):
            p = (RADICE / 'img' / f).resolve()
            if p.is_file() and (RADICE / 'img') in p.parents: p.unlink()
        ris.get('info', {}).get('oggetti', {}).pop(k, None)
        if k not in tolti: tolti.append(k)
        if trovato: fatti.append(k)
    cat_p.write_text(json.dumps(cat, indent=1, ensure_ascii=False) + '\n')
    ris_p.write_text(json.dumps(ris, indent=2, ensure_ascii=False) + '\n')
    return chiavi, fatti


if __name__ == '__main__':
    chiavi = da_testo(os.environ.get('TESTO', '')) if sys.argv[1:] == ['--da-testo'] else sys.argv[1:]
    tutte, fatti = togli(chiavi)
    print(f'Tolti {len(fatti)} oggetti dal catalogo ({len(tutte)} nell\'elenco): {", ".join(fatti) or "nessuno"}')
    Path(os.environ.get('ESITO', '/dev/null')).write_text(f'{len(fatti)}|{", ".join(fatti)}')
