#!/usr/bin/env python3
"""Elenco dei file dell'app con la loro impronta, per gli aggiornamenti leggeri.

Scrive file.json: { "version": "x.y.z", "file": { "percorso": ["impronta", byte], ... } }.
L'app confronta questo elenco con quello che ha già e scarica solo i file cambiati.

Se qualche file è cambiato e version.json ha ancora la stessa versione di file.json,
la versione sale da sola di un numero (1.2.3 -> 1.2.4). Per un salto più grande
(1.3.0) si cambia a mano version.json, scrivendo anche "novita".

Si lancia dalla cartella principale:  python3 strumenti/versione.py
GitHub lo fa da solo a ogni modifica su main (.github/workflows/versione.yml).
"""
import hashlib, json, os, sys

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESCLUSI_CARTELLE = {'.git', '.github', '__pycache__', 'node_modules', 'arrivi', 'strumenti'}  # strumenti: catalogo e script, l'app non li usa
ESCLUSI_FILE = {'file.json', 'version.json', '.gitignore', '.nojekyll'}
ESCLUSE_ESTENSIONI = {'.md', '.py', '.yml', '.yaml'}


def elenco():
    out = {}
    for cartella, sotto, nomi in os.walk(RADICE):
        sotto[:] = sorted(d for d in sotto if d not in ESCLUSI_CARTELLE and not d.startswith('.'))
        for n in sorted(nomi):
            if n in ESCLUSI_FILE or os.path.splitext(n)[1].lower() in ESCLUSE_ESTENSIONI or n.startswith('.'):
                continue
            p = os.path.join(cartella, n)
            dati = open(p, 'rb').read()
            rel = os.path.relpath(p, RADICE).replace(os.sep, '/')
            out[rel] = [hashlib.sha256(dati).hexdigest()[:16], len(dati)]
    return out


def main():
    pv, pf = os.path.join(RADICE, 'version.json'), os.path.join(RADICE, 'file.json')
    ver = json.load(open(pv, encoding='utf-8'))
    vecchio = json.load(open(pf, encoding='utf-8')) if os.path.exists(pf) else {}
    nuovo = elenco()
    cambiati = vecchio.get('file') != nuovo
    if cambiati and vecchio.get('version') == ver['version']:
        a, b, c = map(int, ver['version'].split('.'))
        ver['version'] = f'{a}.{b}.{c + 1}'
        ver.pop('novita', None)  # le novità scritte a mano valgono per la versione per cui sono state scritte
        with open(pv, 'w', encoding='utf-8') as f:
            json.dump(ver, f, ensure_ascii=False, indent=1); f.write('\n')
    if cambiati or vecchio.get('version') != ver['version']:
        with open(pf, 'w', encoding='utf-8') as f:
            json.dump({'version': ver['version'], 'file': nuovo}, f, ensure_ascii=False, separators=(',', ':'))
            f.write('\n')
        print(f"versione {ver['version']}: {len(nuovo)} file, {sum(v[1] for v in nuovo.values()) / 1e6:.1f} MB")
    else:
        print(f"versione {ver['version']}: nessun cambiamento")


if __name__ == '__main__':
    sys.exit(main())
