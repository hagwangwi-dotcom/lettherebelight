#!/usr/bin/env python3
"""web/ 폴더의 화면을 한 파일로 묶어 앱의 WebContent.swift와, 앱이 자동 업데이트로 받아 갈 web/app.html·app.json을 만듭니다."""
import base64, hashlib, json, pathlib, re
API = 2  # 이 화면을 열 수 있는 앱의 최소 판 번호. Native.swift의 api와 함께 올립니다.
root = pathlib.Path(__file__).resolve().parent.parent
index, note = root / 'web/index.html', root / 'web/version.json'
META = re.compile(r'(<meta name="build" content=")\d*(">)')

def bundle():
    html = re.sub(r'<script src="([\w.]+)"></script>', lambda m: '<script>\n' + (root / 'web' / m[1]).read_text().replace('</script', '<\\/script') + '\n</script>', index.read_text())
    assert 'src="' not in html
    return html

# 내용이 바뀔 때만 버전 번호가 하나 올라갑니다.
sha = lambda text: hashlib.sha256(text.encode()).hexdigest()
old = json.loads(note.read_text()) if note.exists() else {'build': 0, 'content': ''}
content = sha(META.sub(r'\g<1>\g<2>', bundle(), count=1))
build = old['build'] if old['content'] == content else old['build'] + 1
text, n = META.subn(rf'\g<1>{build}\g<2>', index.read_text(), count=1)
assert n == 1
if text != index.read_text(): index.write_text(text)
if build != old['build']: note.write_text(json.dumps({'build': build, 'content': content}) + '\n')

html = bundle()
data = html.encode()
(root / 'test/app.html').write_bytes(data)
(root / 'web/app.html').write_bytes(data)
(root / 'web/app.json').write_text(json.dumps({'build': build, 'api': API, 'size': len(data), 'sha256': hashlib.sha256(data).hexdigest()}) + '\n')
b = base64.b64encode(data).decode()
lines = '\n'.join(b[i:i + 120] for i in range(0, len(b), 120))
(root / 'LightRemote.swiftpm/WebContent.swift').write_text(f'// tools/build.py가 web/ 폴더에서 만든 파일입니다. 직접 고치지 마세요.\nenum WebContent {{\n    static let build = {build}\n    static let base64 = """\n' + lines + '\n"""\n}\n')
print('버전', build / 10, f'(번호 {build})', '· 앱 화면', len(data) // 1024, 'KB')
