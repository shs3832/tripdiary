# 여행 화면 구조 정리와 Pretendard 웹폰트

[구현 커밋 911c9cc](https://github.com/shs3832/tripdiary/commit/911c9ccaefb103b091a28400772a802e41391a93) · [Notion 프런트엔드 구조 결정과 작업 기준](https://app.notion.com/p/43921229f0ec8181a76dc8b4dc025c7b)

## 사용자 흐름과 완료 기준

- 여행 노트에서 빠른 카드 추가, 상세 편집, 일정 배치를 기존 URL과 작업 순서로 이용한다. 초안 유지와 저장 실패 후 복구 흐름을 회귀 검증한다.
- 저장 동작과 화면 변경 위치를 각각 찾을 수 있도록 여행 노트·카드 편집을 페이지, 코어, 프레젠테이션으로 나눈다. 요청과 응답 처리, 공용 타입의 위치도 명확히 한다.
- 로그인과 여행 화면에서 기기의 글꼴 설치 여부와 관계없이 앱이 제공하는 Pretendard를 사용한다.

## 주요 결정과 이유

- 사용자가 **페이지 → 코어 → 프레젠테이션**, 공용 타입과 통신 코드 분리, Pretendard의 앱 내 배포를 정했다. Codex는 이 기준을 여행 노트와 카드 편집에 적용하고 의존성 검사와 브라우저 회귀 검증을 진행했다.
- [페이지](../src/app/trips/%5BtripId%5D/page.tsx)는 라우트 입력을 [코어](../src/features/trips/core/trip-workspace.tsx)에 전달한다. 코어는 탭·저장·재시도와 화면 간 상태를 연결하고 [프레젠테이션](../src/features/trips/presentation/trip-workspace-view.tsx)에 값과 이벤트를 전달한다. 일정 페이지 번호와 화면별 CSS Module은 프레젠테이션에 둔다.
- [API 모듈](../src/features/trips/data/workspace-api.ts)은 HTTP 요청과 응답 해석을, [쿼리 모듈](../src/features/trips/data/workspace-query.ts)은 TanStack Query 키와 재조회를 맡는다. 여행·카드·작업공간의 계약은 [공용 타입](../src/types/trip.ts)에 둔다. 화면을 오가며 쓰는 초안은 Zustand에 둔다.
- [Pretendard Variable v1.3.9](https://github.com/orioncactus/pretendard/releases/tag/v1.3.9)의 WOFF2 한 파일을 포함하고, [루트 레이아웃](../src/app/layout.tsx)의 `next/font/local`로 적용한다. [OFL 라이선스 원문](../public/licenses/Pretendard-OFL.txt)도 함께 제공한다.

## 실제 검증 결과

| 검증 | 확인한 결과 |
| --- | --- |
| 정적 검사 | 구조 정리와 웹폰트 반영 후 프런트엔드 린트·타입 검사·프로덕션 빌드가 통과했다. 프레젠테이션 파일 5개가 코어, API, TanStack Query, Zustand에 직접 의존하지 않는 것을 소스에서 확인했다. |
| 여행 화면 회귀 | 로컬 Chromium과 모의 API로 탭·편집 이동 후 빠른 입력 초안, 연속 제출 시 POST 한 번, 응답 유실 후 동일 키·본문 재시도, 목록 응답 오류 후 GET만 재시도를 확인했다. 키보드 탭 변경, 미저장 편집 이탈, 카드 편집 저장, 기존 링크 보존, 일정 배치·취소, 로그아웃도 검증했다. |
| 웹폰트 | 프로덕션 빌드를 실행해 Chromium의 로그인 제목·버튼과 모바일 너비 여행 노트의 제목·라벨이 실제 웹폰트인 Pretendard Variable로 그려지는 것을 확인했다. 폰트 요청은 앱 주소에서 `200`을 반환했고, 폰트 라이선스도 앱에서 열렸다. |

## 남은 확인

- 내 여행 목록과 새 여행 만들기의 화면 구조는 해당 흐름을 정리할 때 같은 기준을 적용한다.
