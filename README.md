# Jeju Family Trip Command Center

Andrew Jiang의 `palantir-for-family-trips`에서 받은 영감을 바탕으로, 제주 가족 여행을 위한 상황실 스타일 대시보드로 다시 구성한 프로젝트입니다.

## 특징

- NAVER Maps JavaScript API v3 기반 제주 지도
- 가족별 도착 상태, 렌터카/숙소/식사/동선 운영 패널
- 일자별 브리핑, 예산 소모율, 체크리스트, 경로 재생 UI
- 우측 상단 `Edit Scenario` 버튼으로 일정, 가족 구성, 위치, 경로, 예산, 숙소 정보를 로컬 편집 가능
- 에디터 안에서 일자를 추가/삭제하며 각 날짜의 route, timeline, meals, tasks를 함께 관리 가능
- API 키가 없어도 전체 UI와 데이터 구조는 먼저 확인 가능

## 실행

```bash
npm install
cp .env.example .env
npm run dev
```

Windows PowerShell에서는 아래처럼 실행하면 됩니다.

```powershell
Copy-Item .env.example .env
npm run dev
```

실행 후 우측 상단의 `Edit Scenario` 버튼을 누르면 샘플 시나리오를 바탕으로 아래 정보를 직접 수정할 수 있습니다.

- 여행 기간, 미션 설명, 인원/차량 메타 정보
- 일자 추가/삭제, 일자별 브리핑, 목표, 리스크
- 메인 루트 시간, 노드 순서, 경로 좌표
- 가족 roster, 위치 노드, 예산, 숙소 정보
- 타임라인, 식사, 작업 보드

저장된 변경은 브라우저 로컬 스토리지에 유지됩니다.

## NAVER Maps 설정

`.env` 파일에 NAVER Maps 클라이언트 아이디를 넣어 주세요.

```bash
VITE_NAVER_MAP_CLIENT_ID=your_naver_map_client_id
```

현재 앱은 NAVER 지도 API v3의 `ncpKeyId` 방식으로 스크립트를 로드합니다. 개발용 웹 서비스 URL에는 Vite 주소를 등록해 두는 편이 안전합니다.

- `http://localhost:5173/*`
- `http://127.0.0.1:5173/*`

## 구조

- `src/App.jsx`: 전체 상황판 레이아웃과 상태 제어
- `src/components/CommandMap.jsx`: NAVER 지도, 마커, 경로, playback 표시
- `src/data/jejuTrip.js`: 제주 일정 샘플 데이터
- `src/hooks/useNaverMaps.js`: NAVER Maps API v3 스크립트 로더

## 참고

- 원본 영감: [andrewjiang/palantir-for-family-trips](https://github.com/andrewjiang/palantir-for-family-trips)
- NAVER Maps JavaScript API v3 문서: [Hello, World](https://navermaps.github.io/maps.js.ncp/docs/tutorial-2-Getting-Started.html)
