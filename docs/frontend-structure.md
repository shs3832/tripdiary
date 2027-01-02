# 여행 화면 구조 정리와 Pretendard 웹폰트

[구현 커밋 911c9cc](https://github.com/shs3832/tripdiary/commit/911c9ccaefb103b091a28400772a802e41391a93) · [Notion 프런트엔드 구조 결정과 작업 기준](https://app.notion.com/p/43921229f0ec8181a76dc8b4dc025c7b)

## 사용자 흐름과 완료 기준

- 여행 노트에서 빠른 카드 추가, 상세 편집, 일정 배치를 기존 URL과 작업 순서로 이용한다. 초안 유지와 저장 실패 후 복구 흐름을 회귀 검증한다.
- 저장 동작과 화면 변경 위치를 각각 찾을 수 있도록 여행 노트·카드 편집을 페이지, 코어, 프레젠테이션으로 나눈다. 요청과 응답 처리, 공용 타입의 위치도 명확히 한다.
- 로그인과 여행 화면에서 기기의 글꼴 설치 여부와 관계없이 앱이 제공하는 Pretendard를 사용한다.

## 주요 결정과 이유

- 사용자가 **페이지 → 코어 → 프레젠테이션**, 공용 타입과 통신 코드 분리, Pretendard의 앱 내 배포를 정했다. Codex는 이 기준을 여행 노트와 카드 편집에 적용하고 의존성 검사와 브라우저 회귀 검증을 진행했다.
- [페이지](../src/app/trips/%5BtripId%5D/page.tsx)는 라우트 입력을 [코어](../src/features/trips/core/trip-workspace.tsx)에 전달한다. 코어는 탭·저장·재시도와 화면 간 상태를 연결하고 [프레젠테이션](../src/features/trips/presentation/trip-workspace-view.tsx)에 값과 이벤트를 전달한다. 화면에만 쓰는 상태와 CSS Module은 프레젠테이션에 둔다. 편집 복귀 시 복원할 일정 페이지는 코어에서 관리한다.
- [API 모듈](../src/features/trips/data/workspace-api.ts)은 HTTP 요청과 응답 해석을, [쿼리 모듈](../src/features/trips/data/workspace-query.ts)은 TanStack Query 키와 재조회를 맡는다. 여행·카드·작업공간의 계약은 [공용 타입](../src/types/trip.ts)에 둔다. 화면을 오가며 쓰는 초안은 Zustand에 둔다.
- [Pretendard Variable v1.3.9](https://github.com/orioncactus/pretendard/releases/tag/v1.3.9)의 WOFF2 한 파일을 포함하고, [루트 레이아웃](../src/app/layout.tsx)의 `next/font/local`로 적용한다. [OFL 라이선스 원문](../public/licenses/Pretendard-OFL.txt)도 함께 제공한다.

## 실제 검증 결과

| 검증 | 확인한 결과 |
| --- | --- |
| 정적 검사 | 구조 정리와 웹폰트 반영 후 프런트엔드 린트·타입 검사·프로덕션 빌드가 통과했다. 프레젠테이션 파일 5개가 코어, API, TanStack Query, Zustand에 직접 의존하지 않는 것을 소스에서 확인했다. |
| 여행 화면 회귀 | 로컬 Chromium과 모의 API로 탭·편집 이동 후 빠른 입력 초안, 연속 제출 시 POST 한 번, 응답 유실 후 동일 키·본문 재시도, 목록 응답 오류 후 GET만 재시도를 확인했다. 키보드 탭 변경, 미저장 편집 이탈, 카드 편집 저장, 기존 링크 보존, 일정 배치·취소, 로그아웃도 검증했다. |
| 웹폰트 | 프로덕션 빌드를 실행해 Chromium의 로그인 제목·버튼과 모바일 너비 여행 노트의 제목·라벨이 실제 웹폰트인 Pretendard Variable로 그려지는 것을 확인했다. 폰트 요청은 앱 주소에서 `200`을 반환했고, 폰트 라이선스도 앱에서 열렸다. |

## 2026-12-26 화면별 책임 정리

[구현 커밋 1634e43](https://github.com/shs3832/tripdiary/commit/1634e43b4b327bd09e3af83edf1355369db9682f)

여행 생성과 카드 생성은 응답이 유실된 뒤에도 한 건만 저장돼야 한다. 기존 여행 생성 폼은 재시도에서 400 또는 403을 받으면 첫 요청 키를 폐기했다. 같은 내용을 한 번 더 제출하면 새로운 키가 발급됐다.

사용자는 기존 구조를 유지하면서 새 여행 생성부터 순서대로 정리하고 백엔드의 구조도 확인하기로 했다. Codex는 두 생성 흐름의 재시도 정책을 공유하고, 기간 변경의 공통 저장 절차를 분리했다. 각 화면은 기존 진입 경로와 결과 안내를 담당한다.

| 변경할 동작 | 담당 코드 |
| --- | --- |
| 여행 생성, 로그인 만료와 재시도 | [여행 생성 코어](../src/features/trips/core/trip-create.tsx)와 [공통 세션 확인](../src/features/trips/core/trip-session.tsx) |
| 생성 요청 중복 방지 | [생성 요청](../src/features/trips/core/creation-request.ts)이 불확실한 POST의 키와 본문을 유지한다. 24시간 경과 또는 키 충돌 시 저장 여부 확인으로 전환한다. |
| 내 여행 목록 | [목록 코어](../src/features/trips/core/trips-list.tsx)가 화면 단위로 QueryClient를 생성한다. [목록 쿼리](../src/features/trips/data/trips-query.ts)가 조회 정책을 정한다. |
| Google 로그인 | [로그인 코어](../src/features/auth/core/login.tsx)가 이동과 실패를 처리하고 [인증 API](../src/features/auth/data/auth-api.ts)가 이동 주소를 검증한다. |
| 작업공간 복귀 | [화면 전환](../src/features/trips/core/use-workspace-flow.ts), [일정 위치](../src/features/trips/core/use-workspace-navigation.ts), [키보드와 포커스](../src/features/trips/core/use-workspace-focus.ts)를 분리했다. |
| 기간과 설정 변경 | [설정 저장](../src/features/trips/core/trip-changes.ts)이 기간 미리보기, 버전 대조, 확인 수 전달, 저장 응답 검증과 캐시 반영을 공유한다. 각 화면이 결과 재조회 이후의 안내와 이동을 정한다. |

`npm run lint`로 계층 간 금지된 import와 데이터 모듈 밖의 직접 fetch 호출을 검사한다. `npm test`는 모의 응답으로 [생성 요청](../tests/creation.test.ts)과 [여행 변경](../tests/trip-changes.test.ts)을 검증한다. `npm run typecheck`와 `npm run build`로 타입과 빌드를 확인한다.

### 구조 변경 검증

- 프런트엔드 린트, 타입 검사, 자동 테스트 14개와 프로덕션 빌드를 통과했다. 금지된 import와 직접 fetch 호출을 넣은 예시도 ESLint가 거부했다.
- 로컬 프로덕션 빌드와 모의 API를 연결해 Chrome에서 확인했다. 390px에서 로그인 오류, 목록 조회 재시도, 여행 생성 응답 유실 → 403 → 성공 시 세 요청의 키와 본문 일치, 탭 키보드 이동과 포커스 복원, 편집 복귀 후 일정 2페이지와 빠른 입력 초안 유지를 확인했다.
- 일정에서 기간 변경을 확인하기 전에는 PATCH가 없었다. 첫 PATCH 응답을 끊고 GET으로 확인한 후 최신 일정을 열 때 PATCH는 총 1회였다. 1280px에서 설정을 통한 날짜 미정 전환과 확인, 목록 재시도 후 삭제 안내 한 번 표시, 빠른 카드 추가 후 목록만 재조회, 카드 배치·삭제와 로그아웃을 확인했다.
- 작성 중인 폼이 세션 변경 후 이동을 막는 현상을 재현했다. 세션 전환 시 이전 폼을 먼저 해제하도록 변경한 뒤 pagehide와 pageshow 복원 이벤트를 모의 실행했다. 동일 계정은 입력을 유지하고 다른 계정은 빈 폼으로 시작했다. 세션이 없으면 로그인 화면으로 돌아갔다.
- 실제 Google 로그인, 실기기에서 뒤로 가기로 화면을 복원하는 동작과 운영 환경 검증이 남아 있다.


### 백엔드 구조 검토

- Route Handler가 HTTP 요청을 받고 공통 래퍼가 인증, 쓰기 요청의 출처 확인, 응답을 담당한다. 여행·카드 서비스는 소유권과 버전을 확인하고 변경을 트랜잭션에서 처리한다. 생성 요청의 멱등키 기록과 실제 생성도 같은 트랜잭션에 들어간다. 검토 기준은 [백엔드 2631dd8](https://github.com/shs3832/tripdiary-be/tree/2631dd848f03365beb9fabaad750fc524968f7ff)이다.
- 세션 엔드포인트에서 세션을 확인한 뒤 인증 핸들러를 호출하는 경로와, 카드 링크 수정이 변경된 링크마다 UPDATE를 실행하는 부분을 확인했다. 실제 조회 횟수와 성능 영향은 측정이 남아 있다.
- 백엔드 린트·타입 검사와 단위 테스트 5개를 통과했다. 새 로컬 PostgreSQL에 마이그레이션을 적용하고 통합 테스트 4개로 여행 접근 범위, 중복 생성 방지, 카드 정렬과 기간 변경, DB 제약을 검증했다.

## 2026-12-27 Paper 공용 컴포넌트와 의존성 검사

[Paper v0.1 화면 적용 커밋 c1f0812](https://github.com/shs3832/tripdiary/commit/c1f081281b8fe6940d956f543d46ff7ab18fa5d2) · [공용 컴포넌트 구현 커밋 6570208](https://github.com/shs3832/tripdiary/commit/6570208f1958206a801d1c970d07c0cff5692cdb)

로그인, 내 여행, 여행 관리, 작업공간과 카드 흐름에 Paper v0.1을 적용했다. 화면과 상태별 시안, 첫 적용 검증은 디자인 지침에서 확인할 수 있다. [Paper 디자인 지침](design/sky-blue.md#로컬-적용과-검증)

Paper 적용 뒤 여러 화면이 버튼과 입력 스타일을 공유하면서 마크업과 접근성 속성을 화면마다 구성했다. 같은 버튼 상태, 입력 오류 연결, 확인창의 취소 동작을 공용 TSX에 모으고 기존 여행·카드 흐름을 유지하는 것이 이번 정리의 완료 기준이다.

- `src/components`에서 버튼과 링크, 아이콘 버튼, 입력과 텍스트 영역, 단순 확인창과 인라인 안내를 공유한다. 저장 버튼은 네이티브 폼을 제출하고, 이동 항목은 링크를 사용한다. 확인창의 취소는 `<form method="dialog">`를 사용한다. [버튼](../src/components/paper-button.tsx) · [입력](../src/components/paper-text-field.tsx) · [확인창](../src/components/paper-confirm-dialog.tsx)
- 여행 날짜 필드와 페이지 이동, 여행 화면 틀, 카드 표시, 삭제 경고, 재로그인 링크는 여행 프레젠테이션에서 공유한다. 저장·충돌·재시도와 영향 미리보기는 기존 흐름을 따른다. 새 여행의 이탈·로그아웃은 기존 `window.confirm`을 사용한다. [여행 화면 컴포넌트](../src/features/trips/presentation/)
- 마무리 점검에서 `src/components`의 코어 별칭 경로와 API 상대 경로가 기존 린트를 통과하는 것을 재현했다. ESLint의 `no-restricted-imports`로 공용 UI의 `src/app`과 `src/features` 정적 import와 재내보내기를 막았다. 검사 예시에서 React·Next.js 링크·공용 타입·같은 계층과 CSS Module·기능 화면의 공용 UI 사용을 허용했고, 코어·API·라우트·기능 화면과 기능 내부 타입을 차단했다. [ESLint 설정](../eslint.config.mjs)

### 확인한 결과

- `npm run lint`, `npm run typecheck`, `npm test` 14개, `git diff --check`, `npm run build`가 통과했다. ESLint에 허용 예시 5개와 금지 예시 6개를 입력해 규칙 적용 범위를 확인했다.
- 로컬 프로덕션 빌드와 모의 API로 Chromium 390px·1280px, WebKit 390px에서 버튼·링크의 역할, 키보드 제출, 응답을 지연시킨 상태에서 `requestSubmit()`을 반복해도 생성 POST와 카드 편집 PATCH가 각각 한 번인 것을 확인했다. 잘못된 링크의 오류 연결과 포커스, Esc·취소·뒤로 가기 시 초안 유지, 날짜 배치·기간 변경, 저장·삭제 충돌 복구도 확인했다.
- Chromium 320px에서 카드 편집·삭제 확인과 DELETE 응답 유실 후 GET 복구를 추가 확인했다. 확인창 취소 시 DELETE는 0회, 확정 시 카드·여행 각각 1회였다. 운영 배포와 실계정·실기기 확인은 이번 로컬 검증 이후의 범위다.

### 컴포넌트 관리 결정

현재는 같은 저장소의 `src/components`와 여행 `presentation`에서 컴포넌트를 관리한다. 공용 UI의 의존성은 ESLint로 검사하고, 저장·취소와 포커스는 앱 화면에서 확인한다.

로딩·오류·확인 상태를 살펴볼 때마다 앱 데이터나 화면을 반복해서 준비하게 되면 Storybook 도입을 검토한다. 첫 범위는 `PaperButton`, `PaperTextField`, `PaperConfirmDialog`의 상태별 예시다. API 요청 횟수, 취소 후 초안 보존, 화면 간 이동은 앱에서 계속 검증한다.

## 2027-01-02 Paper 화면 개편과 회귀 검증

합의한 모바일 시안에 맞춰 로그인, 내 여행, 여행 노트·일정, 날짜 달력과 편집·확인 화면을 정리했다. 여행 화면 상단에서 로그아웃에 바로 접근할 수 있고, PC와 모바일의 노트 편집에서는 하단 `저장된 링크`에서 저장한 URL을 연다. [구현 커밋 69341ca](https://github.com/shs3832/tripdiary/commit/69341ca2796d86e3218ca3f65e67692d63cb77c5) · [사용자 흐름과 화면 기준](https://app.notion.com/p/42021229f0ec81d89e25c7536562ab9d)

- 로컬 프로덕션 빌드와 모의 API를 사용해 Chromium·WebKit의 모바일 320·390px와 PC 1280px에서 상단 버튼 배치, 로그아웃 취소·실패 시 초안 보존, 링크 편집과 저장, 일정 이동 및 기간 변경을 확인했다.
- 린트, 타입 검사, 단위 테스트 16개, 프로덕션 빌드가 통과했다. 실계정 로그인·저장·삭제와 휴대폰 터치 순서 변경 및 기기 간 복원은 별도 확인 범위다.

### 나가기와 로그아웃 확인창 정리

새 여행의 코어는 초안 확인과 화면 이동을 담당하고, 확인창은 화면 계층에서 렌더링한다. 여행의 나가기·로그아웃 확인창은 PC에서 `계속 편집`, 모바일에서 실행 버튼을 강조한다. 삭제 확인창은 삭제 버튼을 위험 동작으로 표시한다. [구현 커밋 fe2d901](https://github.com/shs3832/tripdiary/commit/fe2d901b551da675fb6e3a392fadacbada2085e4)

- Chromium·WebKit의 390px·1280px에서 버튼별 배경색, 취소 시 초안 보존, 확정 시 이동·로그아웃, 삭제 취소와 요청 1회를 모의 API로 확인했다. 린트, 타입 검사, 단위 테스트 16개, 프로덕션 빌드가 통과했다.

### 모바일 화면 개편 마무리

휴대폰에서 확인한 내 여행 진입과 여행 카드의 표시를 정리했다. 첫 진입에는 스피너와 `내 여행을 불러오는 중입니다.`를 표시한다. 사진이 없는 작은 여행 카드는 전체 너비의 썸네일 중앙에 다이어리 그림을 둔다. 여행 노트 카드는 내용에 맞춰 높이가 늘어나며 위아래 12px의 여백을 사용한다.

모바일 여행 제목 오른쪽 `설정`에서 여행 설정과 기간 달력을 연다. 기간이 미정이면 메뉴에 `기간 설정`을 표시하고 일정 본문에서도 달력에 접근할 수 있다. 이 변경으로 Paper의 큰 화면 개편을 마무리했다. 로컬 구현 커밋 `fe9e48f` · [사용자 흐름과 화면 기준](https://app.notion.com/p/42021229f0ec81d89e25c7536562ab9d)

- 모의 API를 연결한 Chromium·WebKit에서 모바일 320–430px와 PC 1280px의 로딩 상태, 카드 배치, 메뉴 표시와 이동을 확인했다. WebKit 390px에서 제목만 있는 노트 카드의 높이는 70px에서 50px로 줄었다. 일정 이동·저장과 로그아웃도 다시 검증했다.
- 린트, 타입 검사, 단위 테스트 16개, 프로덕션 빌드가 통과했다. 후속 수정은 운영 반영 전이다.
