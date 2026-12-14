#!/usr/bin/env python3
"""Toglie l'alone chiaro attorno a oggetti GIÀ ritagliati (webp con trasparenza), quando la tavola
non è più disponibile. Parte dal trasparente ed entra nei pixel chiari e poco colorati, al massimo `prof` pixel.
Non usarlo su luci, fumo, neve, magie: il loro chiaro è voluto (es. tomo-fluttuante peggiora).

Uso:  python3 strumenti/togli_aloni_ritagli.py img/oggetti/ghirlanda-fiori-1.webp [...]
(14/12: usato su tutti gli oggetti della tavola D161, feste.)
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage


def togli_alone(im, prof=16, soglia=140, sat_max=70):
    a = np.asarray(im.convert('RGBA')).astype(np.float32); rgb = a[..., :3]; al = a[..., 3]
    mn = rgb.min(-1); sat = rgb.max(-1) - mn
    chiaro = (mn > soglia) & (sat < sat_max) & (al > 0)
    fuori = al < 40; reg = fuori.copy()
    for _ in range(prof):
        nuovo = ndimage.binary_dilation(reg) & (chiaro | fuori)
        if (nuovo == reg).all(): break
        reg = nuovo
    al2 = np.where(reg & ~fuori, 0, al)
    d = ndimage.distance_transform_edt(al2 > 40); fascia = (d > 0) & (d <= 2)
    al2 = np.where(fascia, np.minimum(al2, d / 2.5 * 255), al2)
    al2 = ndimage.gaussian_filter(al2, .5) * (al2 > 0)
    aa = np.clip(al2 / 255, 1e-3, 1)[..., None]
    c = np.where(fascia[..., None] & (mn[..., None] > 140), np.clip((rgb - (1 - aa) * 235) / aa, 0, 255), rgb)
    return Image.fromarray(np.dstack([c, al2]).clip(0, 255).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    for f in sys.argv[1:]:
        togli_alone(Image.open(f)).save(f, 'WEBP', quality=88); print(f)
