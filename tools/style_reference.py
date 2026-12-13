"""Separate the approved lineup on solid green and extract two design references."""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ART = Path(__file__).resolve().parents[1] / 'art_src'
GREEN = (0, 255, 0)


def main():
    source = Image.open(ART / 'raw/style/lineup.png').convert('RGB')
    r, g, b = np.asarray(source, dtype=np.int16).transpose(2, 0, 1)
    mask = Image.fromarray((255 * (g - np.maximum(r, b) < 70)).astype('uint8')).copy()
    lineup = Image.new('RGB', (2900, 724), GREEN)
    for i, x in enumerate([200, 600, 1100, 1500, 1950]):
        ImageDraw.floodfill(mask, (x, 375), 128 + i)
        part = mask.point(lambda p: 255 if p == 128 + i else 0)
        box = part.getbbox()
        print(i, box)
        part = part.crop(box)
        assert 320 < part.width < 570 and 500 < part.height < 670
        pose = Image.new('RGB', (580, 724), GREEN)
        pose.paste(source.crop(box), ((580 - part.width) // 2, 670 - part.height), part)
        lineup.paste(pose, (i * 580, 0))
        if i in (0, 4):
            pose.save(ART / 'style' / ('mcpain.png' if i == 0 else 'tuxinator.png'))
    lineup.save(ART / 'style/style_ref.png')


if __name__ == '__main__':
    main()
