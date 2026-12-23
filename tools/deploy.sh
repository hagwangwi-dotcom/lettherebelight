#!/bin/bash
# "배포": 앱 묶기 → 전체 시험 → 커밋 → GitHub에 올리기. 시험이 하나라도 실패하면 올리지 않습니다.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -d node_modules ] || npm ci
npm test
git add -A
# 조명 키가 든 백업이나 비밀 파일이 섞이면 멈춥니다. 저장소는 공개입니다.
if git diff --cached --name-only | grep -Ei '(백업|backup.*\.json|data\.json|\.env|\.p8|\.p12|\.mobileprovision)$'; then echo '올리면 안 되는 파일이 있어 멈췄습니다.'; exit 1; fi
if git diff --cached -G'"netKey": ?"[0-9a-f]{32}"' --name-only | grep -v '^test/'; then echo '조명 키로 보이는 값이 있어 멈췄습니다.'; exit 1; fi
git diff --cached --quiet && echo '바뀐 내용이 없습니다.' || git commit -q -m "${1:-조명 리모컨 업데이트}" ${2:+-m "$2"}
git push origin HEAD:main
git log -1 --format='올린 버전: %h %s'
