# Trip Diary 프런트엔드

Next.js App Router와 TypeScript로 구성한 Trip Diary 웹 앱이다.

## 로컬 실행

```sh
nvm install
nvm use
npm ci
npm run dev
```

브라우저에서 [localhost:3000](http://localhost:3000/)을 연다. 로그인 후 `내 여행`으로 이동한다.

## Google 로그인 연결

- 로컬 백엔드는 3001번 포트에서 실행한다. 백엔드의 `BETTER_AUTH_URL`은 브라우저 주소인 `http://localhost:3000`으로 설정하고, 이 주소의 `/api/auth/callback/google`을 Google OAuth 리디렉션 URI에 등록한다.
- 개발 서버는 `/api/*` 요청을 같은 경로로 `http://127.0.0.1:3001`에 전달한다. 다른 백엔드로 전달하려면 프런트엔드의 `TRIP_DIARY_API_ORIGIN`에 백엔드 주소를 설정한다. 프로덕션에서는 빌드 전에 이 환경 변수를 설정한다.

## 기능 기록

- [Google 로그인·내 여행·로그아웃 구현과 검증](docs/auth-trips.md)
- [새 여행 만들기 결정과 검증](docs/new-trip.md)
- [여행 노트에 첫 카드 추가](docs/quick-card.md)
- [카드 상세 편집과 참고 링크 관리](docs/card-edit.md)
- [미배정 카드의 첫 일정 배치](docs/card-placement.md)
- [여행 화면 구조 정리와 Pretendard 웹폰트 검증](docs/frontend-structure.md)

## 검사

```sh
npm run lint
npm run typecheck
npm run build
```
