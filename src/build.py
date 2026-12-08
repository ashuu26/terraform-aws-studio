# Keeps each studio page in step with its source manifest. No build is needed to run the
# site: aws/, azure/ and gcp/index.html load the CSS and JS sources directly.
#
#   python3 src/build.py                  rewrite the <link>/<script> lists in every page from the manifests
#   python3 src/build.py aws              the same for one studio
#   python3 src/build.py --check          exit 1 if a page's lists do not match its manifest (for CI)
#   python3 src/build.py --bundle DIR     also write one self-contained page per studio to DIR/<studio>.html
#                                         (inlined CSS and JS, for offline use or hosts that need one file)
#
# src/<studio>/manifest.json lists the sources in load order:
#   css        stylesheets
#   generator  service registry, services, engine and learning content (also loaded by test.js)
#   ui         browser-only files
# The pages mark the generated lists with <!-- build:css --> ... <!-- /build:css --> and
# <!-- build:js --> ... <!-- /build:js -->. Edit everything else in the page by hand.
# Classic scripts share one global scope, so order matters: core.js first, then each
# category's _category.js before its services, and the UI last.
import json, os, pathlib, re, sys

SRC = pathlib.Path(__file__).resolve().parent
ROOT = SRC.parent
STUDIOS = ['aws', 'azure', 'gcp']
BLOCK = r'([ \t]*)<!-- build:{0} -->\n.*?<!-- /build:{0} -->'


def read(p):
    return p.read_text(encoding='utf-8')


def load(studio):
    d = SRC / studio
    m = json.loads(read(d / 'manifest.json'))
    page = ROOT / studio / 'index.html'
    url = lambda f: pathlib.PurePath(os.path.relpath(d / f, page.parent)).as_posix()
    return d, m, page, url


def synced(studio):
    """The page text with its css/js lists regenerated from the manifest."""
    d, m, page, url = load(studio)
    html = read(page)
    lists = {
        'css': ['<link rel="stylesheet" href="%s">' % url(f) for f in m['css']],
        'js': ['<script src="%s"></script>' % url(f) for f in m['generator'] + m['ui']],
    }
    for name, tags in lists.items():
        rx = re.compile(BLOCK.format(name), re.S)
        if not rx.search(html):
            sys.exit('%s: missing <!-- build:%s --> block' % (page.relative_to(ROOT), name))
        html = rx.sub(lambda mt: '\n'.join([mt.group(1) + '<!-- build:%s -->' % name] + [mt.group(1) + t for t in tags]
                                           + [mt.group(1) + '<!-- /build:%s -->' % name]), html, count=1)
    return page, html


def bundle(studio, html):
    """One self-contained page: the same sources inlined into one strict-mode IIFE."""
    d, m, _, _ = load(studio)
    strip = lambda s: re.sub(r"^if \(typeof module[^\n]*\n?", "", s, flags=re.M)
    js = "\n".join(strip(read(d / f)) for f in m['generator'] + m['ui'])
    js = "(function () {\n'use strict';\n" + js + "\n})();\n"
    assert "</script" not in js, studio + ': a source contains </script'
    css = "\n".join(read(d / f) for f in m['css'])
    html = re.sub(BLOCK.format('css'), lambda mt: mt.group(1) + '<style>' + css + '</style>', html, flags=re.S)
    return re.sub(BLOCK.format('js'), lambda mt: mt.group(1) + '<script>' + js + '</script>', html, flags=re.S)


def main(args):
    check = '--check' in args
    out_dir = None
    if '--bundle' in args:
        i = args.index('--bundle')
        if i + 1 >= len(args):
            sys.exit('--bundle needs an output folder')
        out_dir = pathlib.Path(args[i + 1]).resolve()
        args = args[:i] + args[i + 2:]
    studios = [a for a in args if a != '--check'] or STUDIOS
    stale = []
    for studio in studios:
        if studio not in STUDIOS:
            sys.exit('unknown studio: %s (expected one of %s)' % (studio, ', '.join(STUDIOS)))
        page, html = synced(studio)
        if check:
            if read(page) != html:
                stale.append(str(page.relative_to(ROOT)))
        elif read(page) != html:
            page.write_text(html, encoding='utf-8')
            print('updated', page.relative_to(ROOT))
        if out_dir:
            out_dir.mkdir(parents=True, exist_ok=True)
            # The bundle keeps the page's ../assets/ links (sign-in, theme, icons), so put DIR one
            # level below the site root, for example dist/.
            target = out_dir / (studio + '.html')
            target.write_text(bundle(studio, html), encoding='utf-8')
            print('bundled', target)
    if stale:
        sys.exit('out of date with the manifest, run python3 src/build.py: ' + ', '.join(stale))
    if check:
        print('pages match their manifests')


if __name__ == '__main__':
    main(sys.argv[1:])
