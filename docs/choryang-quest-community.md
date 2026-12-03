# 초량 퀘스트·회원·코스 후기 (2026-11-28)

## 사용 흐름

- `/quests/choryang`: 옛 백제병원 → 168계단 → 김민부전망대의 세 가지 질문/기억 미션. 공개 안내·맛집 후보는 로그인 없이 읽는다. 위치 확인 또는 명시적인 수동 기록으로 순서대로 완료한다.
- 각 미션 완료 후 장소 이야기를 읽고, 세 미션 완료 시 계정에 초량 배지를 저장한다. 모두 위치 확인이면 위치 기록, 하나라도 수동이면 수동 여행 기록 배지다. 구매·식사·전체 경로 도보 인증은 요구하거나 증명하지 않는다.
- 명란브랜드연구소(기존 공개 food ID 1475)를 인근 식사·휴식 후보로 연결한다. 정보는 처음부터 열람 가능하며 숨은 맛집·영업·할인·제휴를 보장하지 않는다. 현재 공개 데이터와 지자체 소개의 메뉴/영업시간 차이를 안내하고 방문 전 확인하게 한다. 원본 레코드 해시 변경 또는 관리자 비공개 시 연결을 중단한다.
- 기존 `/courses`의 150개 코스·지도·코스 조립·상품 연결은 유지한다. 코스 상세 맨 아래에 해당 코스의 후기·꿀팁을 추가했다. 초량 퀘스트도 별도의 글 목록을 갖는다.
- `/account`: 아이디/비밀번호 가입·로그인·로그아웃, 복구 코드로 비밀번호 재설정, 비밀번호 확인 후 회원 탈퇴. 운영자 계정과 회원 계정은 별개다. 이메일/SNS 로그인은 이번 범위에 없다.
- 후기·꿀팁은 종류, 방문 날짜, 원문 언어, 본문을 저장한다. 작성자만 수정/삭제할 수 있다. 새 글과 수정 글은 승인 대기이며 작성자에게만 보인다. `/admin`의 후기·꿀팁 관리에서 별도 운영자가 승인하면 공개된다. 신고도 이 화면에서 처리한다. 샘플 글을 실제 여행자의 후기처럼 게시하지 않는다.

## 근거와 현장 검증 범위

- 부산 동구 문화관광 초량 이바구길: <https://www.bsdonggu.go.kr/tour/index.donggu?menuCd=DOM_000000307001002001> 및 <https://www.bsdonggu.go.kr/tour/index.donggu?menuCd=DOM_000000310002002000>. 장소·주소·옛 병원·생활 계단 설명 근거.
- 백제병원 좌표는 기존 출처 고정 관광명소 266의 공공데이터 좌표를 재사용했다. 원 출처: <https://www.data.go.kr/data/15063481/openapi.do>.
- 168계단 좌표는 한국관광공사 페이지의 공개 좌표: <https://english.visitkorea.or.kr/svc/whereToGo/locIntrdn/rgnContentsView.do?vcontsId=68412>.
- 김민부전망대 좌표는 전국관광지 공공데이터 미러: <https://ger.clubrichtour.co.kr/bbs/board.php?bo_table=public_trrsrt&wr_id=679>. 미러 좌표로 현장 입구를 확정하지 않는다.
- 데이터 검토일은 2026-11-28. 현장 검증은 수행하지 않았다(`fieldValidation: not-performed`). 경사·주민 통행·낮 방문·시설 이용 가능 여부를 안내한다. 운영 전 입구 좌표와 계단 동선, 접근성, 식당 영업 정보를 현장 확인해야 한다.
- 위치 확인은 버튼을 누른 순간의 브라우저 위치만 사용한다. 잠정 기준은 목적지 40m 이내, 정확도 40m 이내, 60초 이내 측정값(미래 허용 10초)이다. 실패·거부 시 수동 기록으로 계속할 수 있다. 브라우저가 제출한 좌표이므로 위조 방지나 실제 완주 보증이 아니며 금전적 보상과 연결하지 않는다.

## 저장·보안·운영

- 회원·세션·버전별 미션 완료 방식/시각·글·신고·요청 제한은 별도의 SQLite에 저장한다. 원시 위치, 이동 이력은 저장하지 않는다. 비밀번호는 scrypt, 세션 토큰과 복구 코드는 해시로 저장한다. 회원 탈퇴 시 계정·세션·미션·작성 글·관련 신고를 함께 삭제한다.
- 복구 코드는 발급 시 화면에 한 번 표시하고 메모리에만 잠시 보관한다. 새로고침 전에 사용자가 따로 보관해야 한다. 코드도 비밀번호도 잃으면 자동 복구할 수 없다. 재설정 시 기존 세션을 폐기하고 새 복구 코드를 발급한다.
- HttpOnly/SameSite=Strict 쿠키, HTTPS에서 Secure, 신뢰 Origin 확인, 회원 CSRF, 소유권 확인, 입력 제한, 로그인/쓰기 요청 제한을 적용했다. 본문은 HTML이 아닌 텍스트로 렌더링한다. 공개 글과 회원 응답은 no-store다. 배지는 퀘스트 버전에 묶이므로 정의가 바뀌면 이전 버전 완료가 새 버전을 자동 완료하지 않는다.
- 로컬 Node는 기본 활성화된다. 운영 Node에서는 `COMMUNITY_ENABLED=true`, 정확한 HTTPS `COMMUNITY_ALLOWED_ORIGINS`(쉼표 구분), 쓰기 가능한 영구 볼륨의 `COMMUNITY_STORAGE_PATH`를 설정한다. 기본 경로는 `var/community/community.sqlite`. 백업/복원은 회원 데이터가 포함된 별도 DB 기준으로 운영자가 관리해야 한다. 정적/Vercel readOnly 환경에서는 쓰기 기능이 비활성화된다.
- Cloudflare Worker 경유 시 `COMMUNITY_PROXY_ENABLED=true`를 명시해야 회원 쿠키와 회원 API 쓰기를 전달한다. 기본값은 비활성화다. Cookie는 db_member만, Set-Cookie는 엄격한 Secure 회원 쿠키만 전달한다. 브라우저 Origin을 Node 허용 목록에 넣고 영구 Node API를 먼저 준비해야 한다. Worker의 관리자 프록시 비활성 정책은 그대로이므로 관리자는 Node의 별도 운영자 화면에서 처리한다. 프록시 뒤의 IP 공유 요청 제한은 실제 운영 트래픽으로 조정해야 한다.
- 이번 작업은 로컬 구현이다. 실제 서비스 배포·운영 환경 변수·회원 데이터 이전·실제 GPS 현장 테스트는 수행하지 않았다.

## 검증 명령

`npm run lint`, `npm run typecheck`, `npm run test -- --run`, `npm run check:providers`, `npm run build`, `npm run data:courses:check`, `npm run data:builder:check`.

브라우저 검사는 기존 미리보기와 충돌하지 않는 4335 포트의 `tests/playwright.community.config.ts`를 사용한다. 예: `npm run test:e2e -- --config tests/playwright.community.config.ts tests/e2e/community.spec.ts tests/e2e/home-courses.spec.ts tests/e2e/course-map.spec.ts tests/e2e/course-builder.spec.ts tests/e2e/language-preference.spec.ts`. 설치된 Chromium 경로가 필요하면 실행 셸에서 `PLAYWRIGHT_BROWSERS_PATH`를 지정한다. 테스트 계정/글은 인메모리 테스트 저장소만 사용한다.
## 2026-11-30 Vercel 영구 DB 연결

사용자의 Storage 연결 지시와 Neon 약관·정보 제공 동의에 따라 전용 dallabusan-members DB(Free, Washington DC/IAD)를 생성하고 dallabusan 프로젝트의 Production에만 연결했다. Preview/Development에는 운영 DB 접근을 부여하지 않았다. Vercel 통합의 Custom Prefix는 COMMUNITY_DATABASE이며 자동 변수명은 COMMUNITY_DATABASE_DATABASE_URL이다. 서버는 명시 COMMUNITY_DATABASE_URL, 통합 변수, 기존 POSTGRES_URL 순으로 선택한다. 실제 연결 값은 Vercel 민감 환경 변수에만 보관하며 코드·로그·프런트에 복사하지 않는다.

이 절은 위의 'Vercel에서 모든 회원 쓰기 비활성'이라는 과거 상태를 전용 원격 DB가 올바르게 설정된 경우에 한해 대체한다. 공공 카탈로그 SQLite는 그대로 readOnlySnapshot이다. 원격 DB가 없거나 비활성/잘못된 TLS·호스트·허용 Origin이면 회원 기능은 닫힌다. COMMUNITY_ENABLED=true 및 COMMUNITY_ALLOWED_ORIGINS=https://dallabusan.com,https://dallabusan.vercel.app를 Production에 설정했다. Neon Auth/Realtime는 앱 로그인에 사용하지 않으며 자체 scrypt/세션 계약을 유지한다.

PostgreSQL 테이블은 db_ 접두사로 분리하고 준비 시 트랜잭션 자문 잠금으로 동시 초기화를 보호한다. 비밀번호 복구는 조건부 갱신과 기존 세션 폐기를 하나의 SQL 원자 연산으로 처리한다. 로그인 시 비밀번호가 바뀌면 오래된 검증 결과로 새 세션을 만들지 않는다. 요청 제한도 DB의 원자 upsert로 적용한다. IP 요청 제한은 Vercel 런타임에서만 플랫폼의 x-vercel-forwarded-for를 사용하며 원시 IP는 저장하지 않는다.

로컬/AWS용 SQLite는 계속 지원한다. 실제 PostgreSQL 의미 검증은 PGlite 기반 tests/integration/community-postgres.test.ts에서 수행하며 SQL 어댑터와 회원 HTTP 흐름을 함께 검사한다. scripts/member-live-check.ts는 공식 운영 주소에서 임시 계정으로 가입·로그인·로그아웃·재로그인·수동 배지·후기 비공개를 검증하고 해당 테스트 계정/글만 정리한다. 자격증명은 출력하지 않는다. 운영자 콘텐츠 관리자 DB는 이번 범위에 포함하지 않으며 기존 별도 운영자 배포 정책을 유지한다.

## 2026-12-03 회원 인증 및 시연 기록

- www 운영 주소가 허용 Origin에서 빠져 가입·로그인이403이던 문제를 확인했다. 운영 허용 목록은 apex/www/기존 Vercel 주소를 정확히 지정한다. 임의 서브도메인이나 요청 Origin을 자동 신뢰하지 않는다. 로컬 .env의 빈 Origin 값은 로컬 기본값으로 해석하고 production의 빈 목록은 계속 차단한다.
- 가입·복구 비밀번호는8~128자이며 기존 계정 로그인 비밀번호는1~128자를 받아 기존 해시로 검증한다. 아이디 입력은 공백 제거·소문자로 정규화하며 신규 비밀번호 기준을 로그인 필드에 표시하지 않는다.5개 언어에 일관되게 적용한다.
- 운영자 인증과 일반 회원 인증은 별개이며 같은 아이디·비밀번호를 설정해도 일반 회원 쿠키로 관리자 기능에 접근할 수 없다. 회원 시연 계정 생성은 scripts/member-demo-setup.ts의 정확한 앱 주소/아이디와 표준 입력 비밀번호를 사용한다. 이미 있는 계정에 비밀번호가 맞지 않으면 덮어쓰지 않는다. 신규 발급 복구 코드는 Git 제외 var/admin에만 보관한다.
- POST /api/community/journal/demo는 로그인·정확한 Origin·CSRF와 confirmation=manual-demo-records를 요구하는 명시적 본인 수동 시연 기록 초기화다. 다른 회원 ID를 받지 않으며 관리자 역할을 부여하지 않는다. 별도의 공개 UI 버튼은 없다. 모든 회원은 기존 수동 체크인과 같은 권한으로 본인 기록을 시연용으로 채울 수 있으며 실제 방문 검증이 아니다.
- 현재 공개 코스 장소의 서버 좌표 지문과 퀘스트 버전을 재사용해 수동 완료만 추가한다. 기존 위치 확인/완료 시각은 덮어쓰지 않는다. journal-demo-v1 표식을 저장해 회원 화면에 시연용임을 고지한다. PostgreSQL/SQLite 모두 원자 배치로 처리하고 다른 계정의 비밀번호·기록을 변경하지 않는다.
- GET /api/community/courses는 현재 회원의 장소 지문별 기록으로 완주한 공개 코스만 계산한다. 장소·좌표·공개 상태가 바뀌면 자동으로 완료했다고 해석하지 않는다. 계정 화면에 개수와 펼칠 수 있는 코스 목록/완료 방법을 표시한다. 원본 코스와 현장 검수 상태는 변경하지 않는다.

인증 요청 제한은 IP 전체60회/15분과 IP+아이디별8회/15분으로 나눴다. 한 회원의 반복 실패가 같은 네트워크의 다른 회원을 함께 막지 않도록 하며, 같은 아이디의 연속 추측 허용 횟수는 이전 공통12회보다 낮춘다. 원시 IP는 저장하지 않고 digest만 사용한다. 요청 동시 해시 계산4개 제한은 유지한다.
