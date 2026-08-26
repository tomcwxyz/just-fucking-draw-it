from pathlib import Path
import re, shutil

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
DIST.mkdir(exist_ok=True)


# Keep templates data-only: regenerate the static module from JSON files before bundling.
template_items = []
import json
for template_path in sorted((ROOT / 'src' / 'templates').glob('*.json')):
    template_items.append(json.loads(template_path.read_text()))
(ROOT / 'src' / 'templates.js').write_text(
    'export const TEMPLATES = ' + json.dumps(template_items, indent=2, ensure_ascii=False) + ';\n\n'
    'export async function loadTemplates() { return TEMPLATES; }\n'
)

modules = [
    'src/assets.js',
    'src/comic-kit.js',
    'src/model.js',
    'src/render.js',
    'src/share.js',
    'src/persistence.js',
    'src/export.js',
    'src/templates.js',
    'src/main.js',
]

parts=[]
for rel in modules:
    text=(ROOT/rel).read_text()
    text=re.sub(r'^import\s+[^;]+;\s*$', '', text, flags=re.MULTILINE)
    text=re.sub(r'^export\s+', '', text, flags=re.MULTILINE)
    parts.append(f'\n// ---- {rel} ----\n{text}')

css=(ROOT/'styles.css').read_text()
js='\n'.join(parts)
html='''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#F5F0E8" />
<meta name="description" content="Cartoons for things that should have been obvious in words." />
<title>Just F*cking Draw It</title>
<style>__CSS__</style>
</head>
<body>
<div id="app"></div>
<script type="module">__JS__</script>
</body>
</html>'''.replace('__CSS__', css).replace('__JS__', js)
(DIST/'index.html').write_text(html)
for name in ['config.public.json','config.local.json','vercel.json']:
    shutil.copy2(ROOT/name,DIST/name)
print(f'Built {DIST / "index.html"} ({(DIST/"index.html").stat().st_size:,} bytes)')