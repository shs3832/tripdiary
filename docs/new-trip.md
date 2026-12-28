# 새 여행 만들기 결정과 검증

[구현 커밋 891f19e](https://github.com/shs3832/tripdiary/commit/891f19e55507a4bb679594b9d8b7f4a2a7d90f56) · [Notion 구현·검증 기록](https://app.notion.com/p/43221229f0ec81fd8e98f3cbf24f5f6f?pvs=204)

## 문제와 제약

첫 사용자가 빈 여행 목록에서 자연스럽게 여행을 만들고, 이름만 입력해도 바로 여행 노트를 열 수 있어야 한다. 여행지와 기간은 선택 입력이다. 응답 유실이나 세션 만료가 생겨도 다시 시도할 수 있어야 한다. [PRD](https://app.notion.com/p/42021229f0ec81a893d3fa2ec1a8fe6d) · [모바일 생성 화면](https://www.figma.com/design/6gpz2AmOnS88zmHxMp6TQ7/Trip-Diary?node-id=38-171)

## 검토한 대안

- 생성 폼부터 만드는 순서와 빈 목록에서 생성 버튼을 보여주는 순서를 검토했다. 첫 사용자가 보는 화면부터 확인하면 진입 위치와 다음 행동을 먼저 점검할 수 있다.
- Next.js 내부 이동과 브라우저 문서 이동을 검토했다. 내부 링크의 `onNavigate`에서는 이동 전에 확인할 수 있고, 문서 이동으로 진입하면 브라우저 뒤로 가기에 기본 이탈 확인을 적용할 수 있다.

## 선택과 이유

- 사용자가 제안한 순서대로 빈 목록 화면을 먼저 만들고, 이후 입력 폼과 저장을 연결했다. 여행 이름의 최대 글자 수는 자유로운 입력을 위해 정해 두지 않았다. 운영에서 긴 제목으로 실제 문제가 생기면 사례를 근거로 재검토한다.
- 기간 선택은 시작일과 종료일을 확정할 때 폼에 반영하고, `여행 만들기`를 누를 때 다른 입력과 함께 저장한다. 날짜는 시간대 없는 `YYYY-MM-DD` 값으로 보낸다.
- 미저장 입력이 있을 때 브라우저 뒤로 가기에서 확인을 받도록 목록에서 폼을 열 때 문서 이동을 사용한다. 생성에 성공하면 `router.replace()`로 폼의 기록을 새 여행 노트로 바꾼다. `/trips` 공통 레이아웃의 세션 상태를 재사용하므로 새 여행 노트로 이동할 때 세션을 다시 조회할 필요가 없다. 새로고침을 진행하면 폼 상태와 요청 키가 초기화된다.
- `POST /api/trips`는 제출 중 추가 실행을 막는다. 저장 결과를 알 수 없으면 같은 요청 본문과 `Idempotency-Key`를 다시 보낸다. 백엔드는 사용자·API 경로·키가 같은 요청의 정리된 입력을 비교한다. 여행과 멱등키 기록을 함께 커밋한 첫 요청이 기준이 된다. `201`과 `data.id`를 확인한 뒤에는 여행 상세 조회만 재시도한다.

[내 여행 목록](../src/features/trips/core/trips-list.tsx) · [생성 흐름](../src/features/trips/core/trip-create.tsx) · [생성 폼](../src/features/trips/presentation/trip-create-view.tsx) · [날짜 선택](../src/features/trips/presentation/trip-period-picker.tsx) · [여행 노트 조회](../src/features/trips/core/trip-workspace.tsx) · [API 전달 규칙](../next.config.ts)

## 검증 결과

Playwright 브라우저와 격리 PostgreSQL, 임시 인증 세션을 사용했다. 오류 응답을 의도적으로 재현한 경우는 아래에 표시했다.

| 시나리오 | 확인한 결과 |
| --- | --- |
| 이름만 생성 | 실제 DB에 한 건이 생기고 여행 노트를 열었다. 공백 이름과 제출 중 추가 제출을 막았다. |
| 여행지와 기간을 함께 생성 | 월을 넘는 기간을 저장했고 새로고침 후에도 값이 보였다. 날짜 선택 취소, 당일치기, 날짜 미정 전환도 확인했다. |
| 생성 응답 유실 | 첫 실제 저장의 `201`을 브라우저에서 끊고 재시도했다. 같은 키와 ID가 사용됐고 목록에는 여행 한 건만 표시됐다. |
| 저장 후 노트 조회 실패 | 첫 상세 조회에 `500`을 재현했다. 다시 시도하자 `GET`만 실행됐다. |
| 입력 오류와 세션 만료 | 모의 `400`에서 필드 오류와 입력 유지, 실제 `401`에서 재로그인 안내와 입력 유지 및 세션 복구 후 재시도를 확인했다. |
| 화면 크기와 기본 검사 | 320px·390px·1280px 브라우저 흐름을 확인했다. 프런트엔드 린트, 타입 검사, 빌드가 통과했다. |

사용자는 빈 상태부터 진행하는 순서, 화면을 먼저 만들고 동작을 붙이는 범위, 제목 길이 정책을 정했다. 이동 방식과 입력 보호의 관계를 질문해 현재 동작의 근거를 검토했다. AI는 기획·디자인 근거 확인, 구현, 실패 재현과 검증을 지원했다. `fetch`의 상태 코드 분기, `useRef`의 유지 범위, 타임아웃과 DB 커밋의 관계를 실제 코드로 함께 살펴봤다. [프론트엔드 문제 해결 스터디](https://app.notion.com/p/40021229f0ec8175bd3ad9f33102d8d8)

## 생성 직후 세션 재사용 검증

[구현 커밋 d8b516f](https://github.com/shs3832/tripdiary/commit/d8b516fdb5ce529fe8bcfd174bcc6c16d37fcd60) · [TD-13 인증 구조 최적화](https://app.notion.com/p/44421229f0ec810486e2dcad7216d972)

- 로컬 프로덕션 빌드와 모의 API를 사용했다. 저장 직후 작업공간이 열릴 때까지 `/api/auth/get-session` 요청은 1회에서 0회로 줄었다.
- Chromium 390px·1280px에서 뒤로 가기 확인을 취소하면 초안이 남고, 생성 후 뒤로 가면 내 여행에서 새 항목을 볼 수 있었다. 새로고침 시의 세션 확인, 작업공간 조회 `401`과 로그아웃 시 로그인 화면 이동도 확인했다. 운영에서의 실계정 검증은 별도로 남아 있다.

## Paper v0.1 입력창

- 새 여행의 여행 이름과 여행지에 52px 높이, 12px 모서리, 고정 라벨을 쓰는 공통 입력창을 적용했다. 여행지는 Phosphor `map-pin` Fill을 재사용한다. 포커스는 입력창 크기를 유지하고, 서버 오류 문구는 해당 입력창과 연결한다. [공통 입력창](../src/components/paper-text-field.tsx) · [입력창 스타일](../src/components/paper-text-field.module.css)
- 로컬 프로덕션 빌드와 모의 API로 Chromium 390px·1280px에서 기본, 포커스, 입력 후, 필드 오류, 제출 중 비활성 상태를 확인했다. `400`에서 값 유지와 오류 연결, 날짜 선택 취소 후 입력과 포커스 복원, 이름만 보낸 요청의 저장·재시도와 기존 여행 설정 입력창을 검증했다. 320px에서는 긴 입력값이 폼 너비를 넘기지 않았다.

## Paper v0.1 날짜 선택 버튼

- 새 여행의 날짜 선택 버튼은 입력창과 52px 높이, 12px 모서리, 16px 좌우 여백, 포커스·오류·비활성 스타일을 공유한다. 날짜를 뜻하는 Phosphor `calendar-blank` Fill과 이동을 나타내는 `caret-right` Bold를 16px로 배치했다. [새 여행 폼](../src/features/trips/presentation/trip-create-view.tsx) · [공통 필드 스타일](../src/components/paper-text-field.module.css)
- 로컬 프로덕션 빌드와 모의 API에서 날짜 미정, 해를 넘는 기간, 당일치기, 취소 후 날짜·이름 유지와 키보드 포커스 복원을 확인했다. 저장 중 날짜 버튼이 비활성화되고 날짜 오류가 해당 버튼과 연결됐다. 기간을 비우면 날짜 필드 없이 저장했다. Chromium 390px·1280px에서 실행했고 320px에서 날짜 문구와 기간이 넘치지 않았다.

## Paper v0.1 제출 버튼

- `여행 만들기`에 공통 Paper Primary 스타일을 적용했다. 저장 중에는 너비를 유지한 채 `만드는 중…`과 Phosphor `circle-notch` Bold를 표시하고 네이티브 비활성 상태로 중복 입력을 막는다. 움직임 줄이기 설정에서는 아이콘이 회전하지 않는다. 실패 후 재시도에는 `arrow-clockwise` Bold를 재사용한다. [공통 스타일](../src/components/paper-button.module.css) · [새 여행 폼](../src/features/trips/presentation/trip-create-view.tsx)
- 로컬 프로덕션 빌드와 모의 API로 Chromium 390px·1280px에서 버튼 상태, Enter 제출, Space 재시도, 저장 중 추가 요청 차단, `400` 후 입력값 유지, 동일한 본문·키를 사용하는 재시도, `409` 후 재제출 차단을 확인했다. 320px에서도 버튼이 폼 안에 표시됐다.

## Paper v0.1 헤더와 배경

- 새 여행 폼의 헤더에 기존 Paper 문구 패턴과 Phosphor `arrow-left` Bold를 적용했다. PC에서는 전체 헤더와 별도로 제목·폼을 560px 너비에 맞췄다. 내 여행 링크와 텍스트형 로그아웃의 터치 영역은 44px 이상이다. [화면 구성](../src/features/trips/presentation/trip-create-view.tsx) · [배치 스타일](../src/features/trips/presentation/trip-create.module.css)
- 로컬 프로덕션 빌드와 모의 API에서 Chromium 390px·1280px로 세션 확인 실패 후 다시 시도, 미저장 입력을 두고 돌아가기 취소·확인, 달력에서 복귀, 저장 후 여행 노트 이동을 확인했다. 로그아웃 취소·처리 중·실패·성공도 재현했다. 취소하거나 로그아웃이 실패해도 입력값이 보존됐다. 320px에서는 헤더와 입력창이 가로로 넘치지 않았다.

## Paper v0.1 여행 기간 설정 화면

- 새 여행에서 여는 달력에 공통 Paper 헤더와 Primary 버튼을 적용했다. 활성 날짜 필드, 시작일·종료일, 기간 안의 날짜를 시각적으로 구별한다. 월 전환은 Phosphor `caret-left`·`caret-right` Bold를 쓴다. 날짜 선택 규칙과 날짜 표기 형식은 기존 흐름을 따른다. [공유 달력](../src/features/trips/presentation/trip-period-picker.tsx) · [Paper 달력 스타일](../src/features/trips/presentation/trip-period-picker.module.css)
- 로컬 프로덕션 빌드와 모의 API로 Chromium 390px·1280px에서 키보드 선택, 해를 넘는 기간, 당일치기, 취소 후 값 유지, 날짜 미정 복귀, 제출 날짜와 기존 기간 변경 화면을 확인했다. 320×640px에서는 6주 달력을 스크롤해도 하단 확인 버튼이 보였으며 날짜 버튼의 터치 영역은 44×44px 이상이었다.

## 남은 질문

- 새 여행의 시작일로 과거 날짜를 선택할 수 있도록 둘지 검토한다.
- 클릭과 키보드 선택을 유지하면서 날짜 범위에 드래그 선택을 제공할지 검토한다.
- 여행 노트의 카드 작성과 여행 삭제는 각각 다음 기능의 범위를 합의한 뒤 진행한다.
