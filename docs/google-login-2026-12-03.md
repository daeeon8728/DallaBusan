# Google 로그인 구현과 운영 설정

사용자 요청으로 Google 웹 로그인을 추가한다. Apple 로그인 신청·구현은 최신 지시로 중단했다. 기존 아이디/비밀번호와 공개 콘텐츠, 회원 ID별 방문·퀘스트·배지는 보존한다.

## 설정

| 항목 | 운영 | 로컬 개발 |
| --- | --- | --- |
| JavaScript 원본 | `https://www.dallabusan.com` | `http://localhost:5173` |
| 승인된 리디렉션 URI | `https://www.dallabusan.com/api/community/auth/google/callback` | `http://localhost:5173/api/community/auth/google/callback` |
| GOOGLE_OAUTH_ORIGIN | `https://www.dallabusan.com` | `http://localhost:5173` |

GOOGLE_CLIENT_ID·GOOGLE_CLIENT_SECRET는 루트 `.env`와 Vercel Production의 Secret 변수로만 관리한다. 실제 값은 문서/소스/프런트 빌드에 포함하지 않는다. GOOGLE_OAUTH_ENABLED=false로 중단할 수 있다. 설정된 origin은 COMMUNITY_ALLOWED_ORIGINS의 정확한 항목이어야 하며 production에서 HTTPS가 아니면 비활성이다. 테스트 런타임은 실제 자격증명을 사용하지 않는다.

운영 로그인은 www로 통일한다. 다른 도메인의 버튼도 www에서 시작하며, 기존 계정 연결은 www의 기존 로그인 세션에서만 실행한다. 로컬은 npm run dev의 5173→3001 프록시를 사용한다. callback의 프로토콜·호스트·경로는 Google 콘솔과 정확히 같아야 한다.

## 동작과 저장

1. 계정 화면의 Google 버튼에서 서버가 고정된 인증 주소로 이동시킨다. `openid profile`만 요청한다. 이메일·연락처·Google 비밀번호·재사용 access/refresh token을 저장하지 않는다.
2. 서버가 state·nonce·S256 PKCE verifier를 발급한다. 브라우저별 HttpOnly/Lax 쿠키와 별도 state 해시를 결합한 10분짜리 일회용 트랜잭션을 회원 DB에 보관한다. HTTPS에서는 Secure·__Host- 접두사·Path=/로 도메인 쿠키 주입을 방지한다.
3. callback에서 트랜잭션을 원자적으로 소모하고 서버에서 code를 교환한다. jose로 Google JWKS 서명(RS256), issuer, audience, exp, iat, nonce, azp를 검증한다. 실패·취소·재사용은 회원 생성/로그인으로 진행하지 않는다.
4. Google의 안정적인 sub를 회원 ID에 연결한다. 새 Google 계정은 무작위 사용자명으로 별도 회원을 생성하며, 이름은 공개 닉네임이 된다는 점을 버튼 주변에 안내한다. 기존 이메일/이름 유사성으로 계정을 합치지 않는다.
5. 기존 기록을 유지하려면 먼저 기존 아이디로 로그인한 뒤 ‘Google 계정 연결’을 누른다. 정확한 Origin·CSRF·살아 있는 기존 세션과 브라우저 결합을 요구한다. 다른 회원에게 연결된 Google ID를 빼앗거나 기존 연결을 덮어쓰지 않는다.
6. 로그인/연결 시 세션을 교체한다. 돌아갈 페이지는 계정/내 여행/일지/초량/코스 ID의 고정 경로만 허용한다. 사용자 URL로 외부 이동시키지 않는다.
7. Google 전용 회원은 비밀번호 입력 없이 Google로 재인증한 뒤 명시적인 탈퇴 요청을 완료할 수 있다. 다른 Google 계정 선택·취소·세션 만료이면 삭제하지 않는다. 삭제는 해당 회원의 연결·방문/후기·세션을 FK cascade로 제거한다. 기존 비밀번호 회원의 탈퇴 방식은 유지한다.

SQLite와 Neon PostgreSQL 모두 identity uniqueness·회원 생성·일회용 트랜잭션 소모를 보장한다. 기존 회원·공공 DB는 덮어쓰지 않는다. 원시 토큰/비밀·인증 코드를 로그나 공개 DTO에 담지 않는다. Google callback은 스크립트 없는 302/no-store/no-referrer 응답으로 계정 페이지에 돌아온다.

## 검증 범위

- 통합: state·쿠키·PKCE, CSRF·기존 기록 유지, 같은 sub 재로그인, 연결 소유권, 만료·취소·오류, Google 전용 탈퇴.
- 실제 암호 검증: 테스트 RSA 서명/JWK로 issuer/aud/exp/nonce/azp/잘못된 서명 토큰 차단. 외부 Google 계정·API는 대역이다.
- PostgreSQL: 별도 store 간 트랜잭션 1회 소모, 동시 가입의 동일 회원 ID, 연결 충돌, 계정 삭제 cascade.
- 브라우저: 5개 언어/360px·768px·1280px, 코스 복귀 인자, 버튼 조작 영역, 취소 안내, 기존 로그인에서 연결 POST/CSRF. 실제 Google 동의 화면 완료는 별도 운영 검증이다.

공식 근거: [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect), [OAuth 웹 서버 흐름](https://developers.google.com/identity/protocols/oauth2/web-server), [jose](https://github.com/panva/jose). Google 콘솔 동의 화면의 게시/테스트 사용자 상태는 실제 계정에서 확인해야 하며, 버튼·빌드 성공만으로 모든 계정의 로그인 성공을 주장하지 않는다.
