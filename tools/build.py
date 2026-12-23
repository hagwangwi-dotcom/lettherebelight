#!/usr/bin/env python3
"""web/ 폴더의 화면을 한 파일로 묶어 앱의 WebContent.swift에 넣습니다."""
import base64, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'web/index.html').read_text()
html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: '<script>\n' + (root / 'web' / m[1]).read_text().replace('</script', '<\\/script') + '\n</script>', html)
assert 'src="' not in html
(root / 'test/app.html').write_text(html)
b = base64.b64encode(html.encode()).decode()
lines = '\n'.join(b[i:i + 120] for i in range(0, len(b), 120))
(root / 'LightRemote.swiftpm/WebContent.swift').write_text('// tools/build.py가 web/ 폴더에서 만든 파일입니다. 직접 고치지 마세요.\nenum WebContent {\n    static let base64 = """\n' + lines + '\n"""\n}\n')
print('앱 화면', len(html) // 1024, 'KB')
