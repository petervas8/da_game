"""Rebuild both runtime logos and their dark-panel proof from the approved raw art."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
import palette


def keyed_logo():
    source = Image.open(ROOT / 'art_src/raw/ui/logo.png').convert('RGB')
    pixels = np.array(source)
    red, green, blue = pixels.astype(np.int16).transpose(2, 0, 1)
    excess = green - np.maximum(red, blue)
    # The outer edge is ink, so green contamination there can be replaced exactly.
    pixels[excess > 8] = palette.INK
    alpha = Image.fromarray(np.uint8(excess < 95) * 255)
    source = Image.fromarray(pixels)
    source.putalpha(alpha)
    return source.crop(alpha.getbbox())


def raster(source, width):
    size = (width, round(source.height * width / source.width))
    small = source.resize(size, Image.Resampling.BOX)
    mask = small.getchannel('A').point(lambda a: 255 if a >= 125 else 0)
    interior = np.array(mask.filter(ImageFilter.MinFilter(3))) > 0
    # Limit intermediate shades on the slanted letter edges, especially at 160 px.
    ramp = ['18141f', 'e83b3b', 'ae2334', 'fb6b1d', 'f79617', 'f9c22b',
            'fbff86', 'ffffff', '8fd3ff', '4d9be6', '4d65b4']
    colors = np.array([palette.hex_to_rgb(c) for c in ramp], dtype=np.int32)
    rgb = np.array(small, dtype=np.int32)[:, :, :3]
    distance = ((rgb[:, :, None, :] - colors) ** 2).sum(axis=-1)
    snapped = colors[distance.argmin(axis=-1)]
    # Preserve the three flat highlight bands even near colour boundaries.
    red, green, blue = rgb.transpose(2, 0, 1)
    warm = (red > 200) & (green > 165) & (blue < 115)
    snapped[warm & (green >= 214)] = palette.FOCUS
    snapped[warm & (green < 214)] = palette.WARNING
    # Clean the small dark fleck inside the first A beside its glint.
    y, x = np.indices(green.shape)
    fleck = ((x > width * .185) & (x < width * .204) &
             (y > width * .147) & (y < width * .178) & (red > 90) & (blue < 112))
    snapped[fleck] = palette.FOCUS
    snapped[~interior] = palette.INK
    out = Image.fromarray(snapped.astype(np.uint8))
    out.putalpha(mask)
    return palette.quantize_image(out)


if __name__ == '__main__':
    source = keyed_logo()
    logos = [raster(source, w) for w in (480, 160)]
    folder = ROOT / 'public/assets/ui'
    folder.mkdir(parents=True, exist_ok=True)
    for name, logo in zip(('logo', 'logo_small'), logos):
        assert palette.is_palette_only(logo)
        logo.save(folder / (name + '.png'))
    proof = Image.new('RGB', (1000, 3 * logos[0].height + 110), palette.PANEL_FILL)
    for logo, x, y, scale in [(logos[0], 20, 20, 1), (logos[1], 590, 40, 1),
                               (logos[1], 590, 150, 2), (logos[0], 20, 90 + logos[0].height, 2)]:
        tile = logo.resize((logo.width * scale, logo.height * scale), Image.Resampling.NEAREST)
        proof.paste(tile, (x, y), tile)
    proof.save(ROOT / 'art_src/mockups/logo_proof.png')
