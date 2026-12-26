"""Generate the Pixel Mountain ridgeline terrain SVGs (footer / business-card motif).

A lightweight procedural stand-in for the original 1.7 MB mountain-wireframe.svg:
stacked ridgelines, each path filled with the background colour so lower ridges
occlude the ones behind them, stroked with a low-opacity line.

Usage:  python3 generate_ridge.py            -> writes ridge-dark/light/blue.svg here
Tweak:  N (rows), P (points per row), peaks (x, height, width), seed.
"""
import math
import random

random.seed(7)
W, H = 1600, 720   # viewBox
N, P = 44, 161     # ridgeline rows, points per row


def table(n):
    return [random.uniform(-1, 1) for _ in range(n)]


OCTAVES = [(table(400), s, a) for s, a in [(0.006, 1), (0.014, .5), (0.035, .22), (0.09, .08)]]


def noise(x, y):
    v = 0
    for tab, s, a in OCTAVES:
        t = x * s + y * 0.37
        i = int(math.floor(t))
        f = t - i
        f = f * f * (3 - 2 * f)
        v += a * (tab[i % 400] * (1 - f) + tab[(i + 1) % 400] * f)
    return v


PEAKS = [(420, 260, 140), (780, 330, 110), (1180, 240, 160), (1430, 170, 90), (150, 150, 120)]


def ridge(x, row):
    h = 0
    for cx, ph, w in PEAKS:
        d = (x - cx + row * 3) / w
        h += ph * math.exp(-d * d) * (0.55 + 0.45 * math.sin(row * 0.31 + cx))
    return max(0, h * (0.35 + 0.65 * math.sin(math.pi * row / N)) + 60 * noise(x, row) + 30)


def svg(bg, stroke, opacity):
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMax slice">',
           f'<rect width="{W}" height="{H}" fill="{bg}"/>']
    for r in range(N):
        base = 150 + r * 13.5
        pts = [f'{j * W / (P - 1):.0f} {base - ridge(j * W / (P - 1), r) * 0.85:.1f}' for j in range(P)]
        d = 'M' + ' L'.join(pts) + f' L{W} {H} L0 {H} Z'
        o = opacity * (0.45 + 0.55 * r / N)
        out.append(f'<path d="{d}" fill="{bg}" stroke="{stroke}" stroke-opacity="{o:.2f}" stroke-width="1.1"/>')
    out.append('</svg>')
    return '\n'.join(out)


if __name__ == '__main__':
    open('ridge-dark.svg', 'w').write(svg('#111111', '#ffffff', 0.34))
    open('ridge-light.svg', 'w').write(svg('#f2f1ed', '#111111', 0.30))
    open('ridge-blue.svg', 'w').write(svg('#0070d5', '#ffffff', 0.42))
