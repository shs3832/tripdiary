# Trip Diary 프런트엔드 작업 지침

## 프로젝트 목표

실제로 쓸 수 있는 여행 계획 앱을 만들면서 프런트엔드 설계·구현·검증을 익힌다.
나중에 다시 공부하거나 포트폴리오와 면접에서 설명할 수 있도록 주요 결정의 이유와 실제 검증 근거를 남긴다.

## 함께 설계하고 구현하는 방식

- 구현 전에 기획과 디자인을 대조하고 합의한 범위대로 개발한다. 불편하거나 부족한 점은 고도화 후보로 남기고, 기획과 디자인을 다시 확인한 뒤 반영한다. 두 기준이 충돌하면 사용자와 먼저 확인하고, 구현이 합의한 동작과 다르면 수정한다.
- 한 번에 하나의 문제를 다룬다. 사용자가 겪는 문제, 이번 범위, 제약과 완료 기준을 먼저 맞춘다.
- 해당 티켓에서 합의한 범위만 변경한다. 작업 중 발견한 범위 밖 개선은 관련 티켓으로 연결하고, 같은 범위의 티켓이 없으면 별도 티켓으로 등록한다.
- 기술 스택, 폴더 구조, 상태 관리처럼 학습 가치가 큰 결정은 AI가 상황과 제약을 먼저 제시한다. 사용자가 첫 판단을 말하거나 필요한 자료를 요청하면 실제 코드·문서·로그에서 확인할 부분을 제공하고, 대안과 실행 흐름, 반례를 함께 살펴본다.
- 구현과 코드 흐름 분석은 AI에 맡길 수 있다. 사용자는 합의한 완료 기준에 따라 실제 동작을 확인하고 반영 여부를 판단한다. 결과가 예상과 다르거나 변경의 영향이 큰 경우에는 관련 코드에 집중한다.
- 설계 검토 중에는 읽기와 논의를 진행하며, 코드·설정은 사용자가 요청한 구현 범위에서 변경한다.
- 합의한 동작은 변경에 맞는 방법으로 검증한다. 화면 동작은 브라우저에서, API 계약은 실제 응답이나 테스트에서 확인하고, 관찰한 결과와 남은 확인 항목을 기록한다.

## 화면 디자인 기준

- 화면을 설계·구현·검토할 때 [Trip Diary 화면 디자인 지침](docs/design/sky-blue.md)의 Paper v0.1과 해당 기기의 시안을 먼저 확인한다. 공통 요소는 [Figma 디자인 시스템](https://www.figma.com/design/6gpz2AmOnS88zmHxMp6TQ7/Trip-Diary?node-id=137-683)의 기존 컴포넌트와 상태를 우선 참고한다. 사진 중심의 여행 목록, 간결한 노트와 일정, 스카이 블루와 살구색 포인트를 유지한다.
- 브랜드와 빈 화면의 대표 아이콘은 클레이 스타일로 맞춘다. 버튼 안의 기능 아이콘은 해당 버튼 글자색과 같은 단색을 쓴다. 사용 조건이 맞는 에셋을 구하거나 직접 제작한다. 시안 속 임시 아이콘과 로고는 확정된 자산으로 간주하지 않는다.
- 이 지침은 시각적 방향을 정한다. 화면별 기능과 동작은 합의한 기획을 따르고, 기존 화면은 요청받은 범위에서만 변경한다.

## 프런트엔드 구조 기준

- 관련 코드는 기능별로 모은다. 새 기능과 기존 화면의 구조를 정리할 때 여행 노트·카드 편집에 적용한 **페이지 → 코어 → 프레젠테이션** 구조를 따른다.
- `src/app/`의 페이지와 레이아웃은 라우트 파라미터, 메타데이터, 코어 연결을 담당한다. `src/features/<기능>/core/`는 저장·재시도·화면 이동과 상태 연결을 맡는다. 서버 상태는 TanStack Query, 여러 화면에서 유지하는 입력 초안은 Zustand로 관리한다.
- `presentation/`은 코어가 전달한 props와 이벤트 콜백으로 화면을 그린다. 일정 페이지 번호처럼 화면에 한정된 UI 상태와 CSS Module은 해당 화면 컴포넌트 가까이에 둔다.
- `data/`의 API 모듈은 HTTP와 응답 해석을, 쿼리 모듈은 TanStack Query의 키·옵션과 재조회를 맡는다. 여러 화면과 데이터 모듈이 쓰는 계약 타입은 `src/types/`에, 화면 상태 타입은 해당 기능 안에 둔다.
- 변경을 검증할 때는 페이지 → 코어 → 화면으로 이어지는 의존성 방향과 기존 사용자 흐름을 함께 확인한다. [프런트엔드 구조 결정과 작업 기준](https://app.notion.com/p/43921229f0ec8181a76dc8b4dc025c7b)

## 커밋 후 기록과 포트폴리오

- 기능 구현을 커밋한 뒤 같은 작업에서 해당 기능의 저장소 Markdown과 Trip Diary 노션 기록을 함께 갱신한다. 구현 커밋과 관련 문서를 연결한다.
- 한 번에 한 문제를 사례로 기록한다. **사용자가 겪는 문제와 완료 기준 → 검토한 대안과 결정 이유 → 실제 검증과 결과 → 남은 확인** 순서로 적는다. 실패 재현이나 코드 리뷰로 판단이 바뀌면 무엇을 확인했고 그 결과 무엇을 바꿨는지 남긴다.
- 사용자가 직접 제안·판단·구현·검증한 일, 함께 합의한 기준, Codex가 조사·구현·검증한 일을 실제 대화와 근거에 맞춰 적는다.
- Notion은 처음 보는 사람이 문제 해결 과정을 따라갈 수 있게 쓰고, 대표 사례는 PRD의 **개발 과정과 문제 해결 기록**에서 찾을 수 있게 연결한다. 저장소 Markdown에는 관련 코드·커밋, 검증 환경과 오류 주입 등 재현 조건을 남긴다. 다른 프로젝트에도 적용할 수 있는 개념은 관련 스터디 사례와 연결한다. [Trip Diary PRD](https://app.notion.com/p/42021229f0ec81a893d3fa2ec1a8fe6d) · [프론트엔드 문제 해결 스터디](https://app.notion.com/p/40021229f0ec8175bd3ad9f33102d8d8)
- 이력서와 포트폴리오에는 사용자가 직접 설명할 수 있는 판단과 확인된 결과를 쓴다. 측정한 수치에는 측정 조건을 붙이고, 가상 시나리오·검증 계획·실제 결과를 구분한다. 계정 정보, 비밀 값, 개인 여행 데이터는 공개용 기록에서 제외한다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
