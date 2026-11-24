# IP 소개 랜딩페이지

스크롤하면 Cocobi → Bebe Bana → Doracura 집을 차례로 지나가고(끝없이 반복), 집을 누르면 문이 열려 캐릭터가 인사한 뒤 IP 소개 화면으로 들어가는 페이지입니다.

| 폴더 | 내용 |
|---|---|
| `web/` | 화면 (TypeScript + Vite) |
| `server/` | IP 정보 API와 배포용 서버 (Python + FastAPI) |
| `server/content/ips.json` | **IP 문구·링크·로고·색상** — 내용 수정은 여기서 |
| `tools/optimize_images.py` | 원본 이미지 → 웹용 이미지 변환 |
| `preview/` | 연출을 맞출 때 쓴 프로토타입 (참고용, 배포 안 함) |

## 처음 설치

```bash
python3 -m venv server/.venv
server/.venv/bin/pip install -r server/requirements-dev.txt
npm --prefix web install
```

## 개발

터미널 두 개에서:

```bash
cd server && .venv/bin/uvicorn app.main:app --reload --port 8000
```

```bash
npm --prefix web run dev
```

<http://localhost:5174> 에서 확인합니다. `/api` 요청은 Vite가 8000번 서버로 넘겨줍니다.

## 배포용 실행

```bash
npm --prefix web run build
cd server && .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

서버 하나가 페이지(`web/dist`)와 API를 함께 제공합니다. <http://localhost:8000>

## 내용 바꾸기

- **문구·링크**: `server/content/ips.json` 수정 → 저장하면 서버 재시작 없이 바로 반영됩니다.
  - 링크 박스에서 `href`를 빼면 "준비 중"으로 흐리게 표시됩니다.
  - 잘못된 형식(https가 아닌 링크, 같은 집 중복 등)은 서버가 거부합니다.
- **이미지**: 원본을 `preview/assets/`에 넣고 아래 명령으로 다시 만듭니다.

  ```bash
  server/.venv/bin/python tools/optimize_images.py
  ```

  각 이미지를 실제로 보이는 최대 크기로 맞추고 WebP로 다시 압축합니다. IP 소개 배경은 1600px·2560px 두 가지로 만들어 화면 크기에 맞는 것만 내려받습니다.
- **연출 타이밍·위치**: `web/src/engine/visit.ts`(타이밍), `web/src/scene/layout.ts`(이미지 위치)

## 테스트

```bash
cd server && .venv/bin/python -m pytest
```

```bash
npm --prefix web test
```

## Vercel 배포

GitHub `main`에 push하면 Vercel이 자동으로 배포합니다. 설정은 `vercel.json`에 있습니다.

- 페이지: `web/`을 빌드한 `web/dist`를 Vercel이 그대로 서빙
- API: `/api/*` 요청은 `api/index.py`(같은 FastAPI 앱)로 전달
- Python 패키지: 루트 `requirements.txt`
- IP 내용 수정: `server/content/ips.json` 수정 후 push
