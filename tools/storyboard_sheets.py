"""Tavole dello storyboard: 2 colonne x 7 righe da storyboard/_index.json.
Da usare dopo render.mjs <progetto> --still scenes, per stampare o condividere lo storyboard. Richiede Pillow.
Uso: python -I tools/tavole_storyboard.py videos/<progetto>"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

sb = Path(sys.argv[1]) / 'storyboard'
frames = json.load(open(sb / '_index.json', encoding='utf-8'))['frames']
TW, TH, LAB, PAD, COLS, ROWS = 960, 540, 44, 16, 2, 7
try:
    font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 30)
except OSError:
    font = ImageFont.load_default()
per = COLS * ROWS
for p in range(0, len(frames), per):
    chunk = frames[p:p + per]
    rows = (len(chunk) + COLS - 1) // COLS
    sheet = Image.new('RGB', (COLS * (TW + PAD) + PAD, rows * (TH + LAB + PAD) + PAD), '#1a1a1a')
    dr = ImageDraw.Draw(sheet)
    for i, f in enumerate(chunk):
        x = PAD + (i % COLS) * (TW + PAD)
        y = PAD + (i // COLS) * (TH + LAB + PAD)
        dr.text((x + 4, y + 6), f['label'], fill='#c6f432', font=font)
        im = Image.open(sb / f['file']).convert('RGB').resize((TW, TH), Image.LANCZOS)
        sheet.paste(im, (x, y + LAB))
    out = sb / f'tavole_{p // per + 1}.png'
    sheet.save(out)
    print(out)
