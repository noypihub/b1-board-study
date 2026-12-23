# Build index.html from the source files.
# Run from the repo root:  python3 src/build.py
import pathlib
s = pathlib.Path(__file__).parent
html = (s/'head.html').read_text() + (s/'data.js').read_text() + '\n' + (s/'app.js').read_text() + '\n</script></body></html>\n'
(s.parent/'index.html').write_text(html)
print('index.html built:', len(html), 'chars')
