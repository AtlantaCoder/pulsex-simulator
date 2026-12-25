#!/usr/bin/env python3
"""Regenerate the small, offline Han font from a local OFL Noto Sans CJK SC TTC.
Requires FontTools. Usage: python scripts/subset-han-font.py [TTC path].
Only characters actually used by fictional token/participant source are included.
"""
from pathlib import Path
import sys
from fontTools.ttLib import TTFont
from fontTools import subset

root = Path(__file__).resolve().parent.parent
source = sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

def han(code: int) -> bool:
    return 0x3000 <= code <= 0x303f or 0x3400 <= code <= 0x9fff or 0xff00 <= code <= 0xffef or 0x20000 <= code <= 0x2fa1f
chars = {ord(c) for base in (root/'engine/src',root/'client/src') for p in base.rglob('*') if p.suffix in ('.ts','.tsx') for c in p.read_text(encoding='utf-8') if han(ord(c))}
# Theme chip and NPC language labels, even if a future data pack omits them.
chars.update(map(ord,'中文'))
font = TTFont(source,fontNumber=2)
missing = chars - set(font.getBestCmap())
if missing:
    raise SystemExit('Missing Han source glyphs: ' + ', '.join(f'U+{c:X}' for c in sorted(missing)))
opts=subset.Options()
opts.name_IDs=[0,1,2,3,4,5,6,13,14,16,17]
opts.name_languages=['*']
sub=subset.Subsetter(options=opts)
sub.populate(unicodes=chars)
sub.subset(font)
# Do not reuse the original primary family / PostScript name for this subset.
family='PulseX Han Subset'
post='PulseXHanSubset-Regular'
for rec in list(font['name'].names):
    value={1:family,2:'Regular',3:post+';subset',4:family+' Regular',6:post,16:family,17:'Regular'}.get(rec.nameID)
    if value: font['name'].setName(value,rec.nameID,rec.platformID,rec.platEncID,rec.langID)
if 'CFF ' in font:
    cff=font['CFF '].cff
    cff.fontNames[0]=post
    top=cff.topDictIndex[0]
    top.FullName=family+' Regular';top.FamilyName=family
font.flavor='woff'
asset=root/'client/src/assets/pulsex-han.woff'
asset.parent.mkdir(parents=True,exist_ok=True)
font.save(asset)
# Confirm actual serialized glyph coverage.
assert chars <= set(TTFont(asset).getBestCmap())
css=root/'client/src/han.css'
css.write_text('''/* Original Noto Sans CJK SC, modified small subset, SIL OFL 1.1. No external URL. */
@font-face {
  font-family: 'PulseX Han';
  src: url('./assets/pulsex-han.woff') format('woff');
  font-style: normal;
  font-weight: 400 700;
  font-display: swap;
  unicode-range: '''+', '.join(f'U+{c:X}' for c in sorted(chars))+''';
}
:root {
  --sans: 'Inter Variable', Inter, 'PulseX Han', 'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif;
  --display: 'Geist Variable', 'Inter Variable', 'PulseX Han', 'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif;
  --mono: 'JetBrains Mono Variable', 'SFMono-Regular', Consolas, 'PulseX Han', 'Noto Sans CJK SC', 'PingFang SC', monospace;
}
[lang="zh-Hans"], .market-theme-cn, .cp-theme-cn, .cp-bot-language {
  font-family: 'PulseX Han', 'Noto Sans CJK SC', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif;
}
.card-identity small, .asset-name small, .cp-project h1, .cp-select select, .cp-tape-actor b, .cp-bot-identity strong {
  font-family: var(--sans);
}
''',encoding='utf-8')
print(f'{len(chars)} codepoints, {asset.stat().st_size} bytes, verified serialized cmap')
