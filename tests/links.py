"""Check every published document, its local resources and the retired routes."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urljoin, urlsplit

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'dist').resolve()
site = 'https://www.vizible.zone'
errors = []
counts = Counter()


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.ids = set()
        self.refs = []
        self.path = path
        self.feed(path.read_text())
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            if attrs['id'] in self.ids:
                errors.append(f'{self.path}: duplicate ID {attrs["id"]}')
            self.ids.add(attrs['id'])
        for key in ('href', 'src', 'poster'):
            if key in attrs and attrs[key] is not None:
                self.refs.append((key, attrs[key]))
        for src in attrs.get('srcset', '').split(','):
            if src.strip():
                self.refs.append(('srcset', src.strip().split()[0]))
        if tag == 'meta' and attrs.get('property') == 'og:image':
            self.refs.append(('og:image', attrs['content']))


pages = {str(path.relative_to(root)): Page(path) for path in root.rglob('*.html')}
if not pages:
    sys.exit('No published pages. Run ./sync-sims.sh first.')
redirects = {}
for line in (root / '_redirects').read_text().splitlines():
    line = line.partition('#')[0].strip()
    if line:
        source, dest, code = line.split()
        redirects[source] = (dest, code)


def check(source, kind, value):
    url = urlsplit(urljoin(f'{site}/{source}', value))
    if url.hostname not in ('www.vizible.zone', 'vizible.zone') or url.scheme not in ('http', 'https'):
        return
    counts[kind] += 1
    pathname = unquote(url.path)
    seen = set()
    while pathname in redirects:
        if pathname in seen:
            errors.append(f'{source}: redirect loop at {pathname}')
            return
        seen.add(pathname)
        pathname = redirects[pathname][0]
    target = root / pathname.lstrip('/')
    if target.is_dir():
        target /= 'index.html'
    if not target.is_file() or not target.resolve().is_relative_to(root):
        errors.append(f'{source}: missing {kind} {value}')
    elif url.fragment and target.suffix == '.html':
        counts['fragments'] += 1
        if unquote(url.fragment) not in pages[str(target.relative_to(root))].ids:
            errors.append(f'{source}: missing fragment in {value}')


for source, page in pages.items():
    for kind, value in page.refs:
        check(source, kind, value)
for path in root.rglob('*.css'):
    for value in re.findall(r'url\(\s*["\']?([^)"\']+)', path.read_text()):
        check(str(path.relative_to(root)), 'css', value)
for source in redirects:
    check('_redirects', 'redirects', source)
for slug in ('closed-compounds', 'smart-cities', 'phone-makers', 'contact-tracing'):
    for suffix in ('', '.html'):
        route = '/' + slug + suffix
        if redirects.get(route) != ('/public-safety.html', '301') or (root / route[1:]).exists():
            errors.append(f'{route} must redirect permanently to the product.')
if errors:
    sys.exit('\n'.join(errors))
print(f'{len(pages)} pages, {counts["href"]} internal hrefs, {counts["fragments"]} fragments, '
      f'{counts["src"] + counts["srcset"] + counts["css"] + counts["og:image"] + counts["poster"]} asset references, '
      f'{counts["redirects"]} redirect rules. All resolved.')
