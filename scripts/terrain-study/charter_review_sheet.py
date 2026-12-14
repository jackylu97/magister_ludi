"""Lay out the unmodified Blender tile proofs from --charter-studies --pictures."""
from pathlib import Path
import sys
from tempfile import gettempdir

from PIL import Image, ImageDraw, ImageFont

STUDY = Path(__file__).resolve().parents[2] / 'art/terrain-study/charter-studies'
PROOFS = Path(gettempdir()) / 'magister-charter-review'
WORKS = [
    ('town-keep', 'Keep', 'The Keeps'),
    ('outpost', 'Outpost', 'Outposts'),
    ('physic-garden', 'Physic Garden', 'The Herbalists’ Charter'),
    ('qanat', 'Qanat', 'The Surveyors’ Charter'),
    ('stone-circle', 'Stone Circle', 'The Megaliths'),
    ('smelter', 'Smelter', 'The Smelters’ Charter'),
    ('hillfort', 'Hillfort', 'The Hillforts'),
    ('baray', 'Baray', 'The Barays'),
    ('polder', 'Polder', 'The Polders'),
    ('stepwell', 'Stepwell', 'The Stepwells'),
    ('cliff-monastery', 'Cliff Monastery', 'The Cliff Monasteries'),
    ('fish-traps', 'Fish Traps', 'The Gathering Grounds'),
    ('totem-pole', 'Totem Pole', 'The Totem Poles'),
    ('wild-orchard', 'Wild Orchard', 'The Gathering Grounds'),
    ('inuksuk', 'Inuksuk', 'The Desert and the Snow'),
    ('nazca-lines', 'Nazca Lines', 'The Desert and the Snow'),
]


def face(size, serif=False):
    family, alt = ('Georgia', 'DejaVuSerif') if serif else ('Arial', 'DejaVuSans')
    for name in [f'/System/Library/Fonts/Supplemental/{family}.ttf', f'{alt}.ttf']:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()


def sheet(filename, title, byline, rows, cols, width):
    gap = 42
    height = round(width * .73)
    step = height + 90
    page = Image.new('RGB', (2 * gap + cols * width, 140 + len(rows) * step), '#f5f0e5')
    ink = ImageDraw.Draw(page)
    ink.text((gap, 59), title, font=face(43, True), fill='#203f39', anchor='lm')
    ink.text((page.width - gap, 62), byline, font=face(18), fill='#825033', anchor='rm')
    name_font, card_font = face(26, True), face(18)
    for i, row in enumerate(rows):
        y = 105 + step * i
        ink.line((gap, y, page.width-gap, y), '#cfc7b0')
        for j, (slug, label, card) in enumerate(row):
            x = round(page.width / 2 + width * (j - (len(row)-1) / 2))
            with Image.open(PROOFS / f'{slug}.png') as proof:
                proof = proof.resize((round(height * proof.width / proof.height), height),
                                     Image.Resampling.LANCZOS)
                page.paste(proof, (x - proof.width // 2, y), proof)
            ink.text((x, y+height+20), label, '#203f39', name_font, anchor='mm')
            ink.text((x, y+height+52), card, '#825033', card_font, anchor='mm')
    page.save(STUDY / filename, quality=94, subsampling=0)


if __name__ == '__main__' and '--countryside' in sys.argv:
    STUDY = STUDY.with_name('countryside-studies')
    PROOFS = PROOFS.with_name('magister-countryside-review')
    sheet('review.jpg', 'The countryside', 'MAGISTER LUDI    /    MODEL STUDIES', [
        [('vineyard', 'Wine plantation', 'Vines on trellises'), ('cotton', 'Cotton plantation', 'Cotton bolls'),
         ('camp', 'Hunting camp', 'Canvas shelter and drying rack')],
        [('mine', 'Mine', 'Timber supports and ore'), ('quarry', 'Quarry', 'Limestone terraces'),
         ('mountain', 'Mountain', 'Snow line and foothills')],
    ], 3, 434)
elif __name__ == '__main__':
    sheet('new-models.jpg', 'Five new works', 'MAGISTER LUDI    /    CHARTER STUDIES',
          [WORKS[:3], [WORKS[3], WORKS[8]]], 3, 516)
    sheet('review.jpg', 'Charter improvements', 'MAGISTER LUDI    /    16 MODEL STUDIES',
          [WORKS[k:k+4] for k in range(0, len(WORKS), 4)], 4, 405)
