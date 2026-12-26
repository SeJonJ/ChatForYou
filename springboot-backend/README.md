# ChatForYou v2 — Spring Boot Backend

WebRTC/Kurento 기반 N:M 화상채팅 플랫폼의 Spring Boot 백엔드 모듈입니다.
WebSocket(STOMP) 시그널링, Redis 분산 상태 관리, Kafka 인스턴스 간 이벤트 전파,
Kurento Media Server 연동, MinIO 녹화 파일 저장을 담당합니다.

---

## 로컬 실행

```bash
# 빌드
./gradlew clean build

# 실행
java -jar build/libs/springboot-backend-*.jar
```

기본 포트: `8443` (SSL). 로컬 테스트 시 `application.properties`의 SSL 설정을 확인하세요.

### 로컬 HTTPS 인증서

개발자마다 인증서를 생성합니다. 키와 로컬 설정은 기존 Git 무시 경로인
`src/main/resources/keystore/`와 `src/main/resources/application.properties`에만 둡니다.
예전에 저장소에서 공유하던 JKS를 다시 추가하지 마세요.

[mkcert 공식 안내](https://github.com/FiloSottile/mkcert)를 기준으로 한 절차입니다.
JDK 17의 `java`·`keytool`과 기존 DB·Redis·Kafka·Kurento 등 로컬 설정이 준비되어 있어야 합니다.
아래 경로는 본인 체크아웃 위치로 바꾸세요. 세 이름을 생성하면 기본 파일명은 `localhost+2.p12`이며,
도구 출력의 파일명이 다르면 이후 경로도 그 이름으로 맞춥니다.
생성 도구가 안내하는 기본 비밀번호는 **본인 터미널에서만 확인하고 Git 무시 로컬 설정에만** 입력합니다.
명령 인자·로그·문서·커밋에 값을 적지 않습니다.

#### macOS 터미널

1. Homebrew로 설치하고 로컬 CA를 신뢰 등록합니다. 관리자 인증은 본인 터미널에서 직접 완료합니다.
   Firefox를 사용하면 `brew install nss`도 먼저 실행합니다.

   ```bash
   cd /path/to/ChatForYou/springboot-backend
   brew install mkcert
   mkcert -install
   ```

2. Git 무시 폴더에서 PKCS12를 생성하고 alias·SAN을 확인합니다.
   keytool의 비밀번호 프롬프트에는 mkcert가 안내한 값을 입력합니다.

   ```bash
   mkdir -p src/main/resources/keystore
   pushd src/main/resources/keystore
   mkcert -pkcs12 localhost 127.0.0.1 ::1
   keytool -list -v -storetype PKCS12 -keystore localhost+2.p12
   popd
   ```

3. 기존 로컬 `src/main/resources/application.properties`에서 이전 SSL 항목은 주석으로 보존하고,
   아래 활성 항목을 한 세트만 둡니다. 두 자리표시자는 **실제 alias·기본 비밀번호로 로컬에서만** 바꿉니다.

   ```properties
   server.port=8443
   server.ssl.enabled=true
   server.ssl.key-store=classpath:keystore/localhost+2.p12
   server.ssl.key-store-type=PKCS12
   server.ssl.key-alias=<keytool에서 확인한 alias>
   server.ssl.key-store-password=<mkcert가 안내한 기본 비밀번호>
   ```

   ```bash
   chmod 600 src/main/resources/keystore/localhost+2.p12 src/main/resources/application.properties
   git check-ignore src/main/resources/keystore/localhost+2.p12 src/main/resources/application.properties
   ./gradlew bootRun
   ```

4. 기동 후 다른 터미널에서 확인합니다. 응답 본문을 저장하지 않으며, 인증서 검증을 켠 채
   `HTTP 200; TLS 0`인지 확인합니다. 확인을 마치면 서버 터미널의 `Ctrl-C`로 종료합니다.

   ```bash
   /usr/bin/curl --fail --silent --show-error --output /dev/null \
     --write-out 'HTTP %{http_code}; TLS %{ssl_verify_result}\n' \
     https://localhost:8443/chatforyou/api/chat/room/list
   ```

#### Windows PowerShell

1. 아래 설치 방법 중 **하나**를 사용합니다. Chocolatey는 필요 시 관리자 PowerShell에서 실행하고,
   Scoop은 본인 사용자 PowerShell에서 실행합니다. 패키지 관리자를 쓰지 않으면
   [공식 GitHub Releases](https://github.com/FiloSottile/mkcert/releases)의 Windows·CPU 아키텍처에 맞는
   바이너리를 `mkcert.exe`로 이름을 맞춰 PATH에 등록합니다.

   ```powershell
   # Chocolatey
   choco install mkcert

   # 또는 Scoop
   scoop bucket add extras
   scoop install mkcert
   ```

2. 프로젝트 폴더로 이동해 신뢰 등록을 완료합니다. 관리자 인증 창이 열리면 직접 처리합니다.

   ```powershell
   Set-Location "C:\path\to\ChatForYou\springboot-backend"
   mkcert -install
   ```

3. Git 무시 폴더에서 PKCS12를 생성하고 alias·SAN을 확인합니다.
   keytool의 비밀번호 프롬프트에는 mkcert가 안내한 값을 입력합니다.

   ```powershell
   New-Item -ItemType Directory -Force .\src\main\resources\keystore | Out-Null
   Push-Location .\src\main\resources\keystore
   mkcert -pkcs12 localhost 127.0.0.1 "::1"
   keytool -list -v -storetype PKCS12 -keystore .\localhost+2.p12
   Pop-Location
   ```

4. 기존 로컬 `src\main\resources\application.properties`를 편집기로 열어 이전 SSL 항목은
   주석으로 보존하고, 아래 활성 항목을 한 세트만 둡니다. alias·비밀번호는 로컬에서만 채웁니다.
   Windows 파일 보안 설정에서도 키·설정의 접근 권한을 본인 계정으로 제한합니다.

   ```properties
   server.port=8443
   server.ssl.enabled=true
   server.ssl.key-store=classpath:keystore/localhost+2.p12
   server.ssl.key-store-type=PKCS12
   server.ssl.key-alias=<keytool에서 확인한 alias>
   server.ssl.key-store-password=<mkcert가 안내한 기본 비밀번호>
   ```

   ```powershell
   git check-ignore src/main/resources/keystore/localhost+2.p12 src/main/resources/application.properties
   .\gradlew.bat bootRun
   ```

5. 기동 후 다른 PowerShell에서 확인합니다. `curl`은 PowerShell 버전에 따라 다른 명령의 alias이므로
   **`curl.exe`**를 사용합니다. 인증서 검증을 켠 채 `HTTP 200; TLS 0`인지 확인하고,
   검증을 마치면 서버 PowerShell의 `Ctrl-C`로 종료합니다.

   ```powershell
   curl.exe --fail --silent --show-error --output NUL --write-out "HTTP %{http_code}; TLS %{ssl_verify_result}\n" https://localhost:8443/chatforyou/api/chat/room/list
   ```

#### Linux와 Node 도구

Linux는 배포판 NSS 도구(예: Debian/Ubuntu의 `sudo apt install libnss3-tools`)를 설치한 후,
공식 GitHub Releases 바이너리 또는 Linux Homebrew의 `brew install mkcert`를 사용합니다.
이후 macOS 절차의 `mkcert -install`·생성·alias 확인·로컬 설정·Gradle 기동 순서를 따르며,
HTTPS 확인 명령의 `/usr/bin/curl` 경로는 설치된 `curl` 경로에 맞춥니다.

Node 도구가 시스템 CA를 사용하지 못하면 **공개 CA만** 추가 신뢰로 지정한 뒤 도구를 실행합니다.

```bash
# macOS/Linux
export NODE_EXTRA_CA_CERTS="$(mkcert -CAROOT)/rootCA.pem"
```

```powershell
# Windows PowerShell
$env:NODE_EXTRA_CA_CERTS = Join-Path (mkcert -CAROOT) 'rootCA.pem'
```

#### 다른 기기 접속과 keytool 대안

휴대폰·다른 PC로 접속할 때는 인증서를 만들 때 실제 접속할 개발 PC의 LAN IP도 이름 목록에 추가하고,
그 주소로 접속합니다. 각 클라이언트는 `mkcert -CAROOT`에 있는 **공개 `rootCA.pem`만** 신뢰 등록해야 합니다.
`rootCA-key.pem`은 CA 개인키이므로 CAROOT 밖으로 복사하거나 공유·커밋하지 않습니다.
mkcert 인증서는 개발 전용이며 운영 인증서로 사용하지 않습니다.

**keytool 대안:** mkcert를 쓸 수 없다면 아래와 같이 PKCS12 자체 서명 키를 생성할 수 있습니다.
비밀번호 인자를 쓰지 않아 대화형으로 입력하며, 이 방법은 브라우저에서 신뢰되지 않아 인증서 경고가 납니다.
경고 무시나 TLS 검증 해제를 정상 HTTPS 검증으로 간주하지 마세요.

```bash
keytool -genkeypair -alias localdev -keyalg RSA -keysize 2048 \
  -validity 365 -storetype PKCS12 \
  -keystore src/main/resources/keystore/localdev.p12 \
  -dname "CN=localhost" -ext "SAN=dns:localhost,ip:127.0.0.1,ip:::1"
```

WebRTC의 카메라·마이크 API는 secure context가 필요합니다. 같은 PC의 `http://localhost`는 예외적으로
허용될 수 있지만, 다른 기기에서 접속하는 `http://LAN-IP`에는 이 예외가 적용되지 않습니다.
이 예외는 원격 접속용 HTTPS 인증서·SAN·신뢰 등록을 대신하지 않습니다.
[MDN 설명](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security),
[Java 17 keytool 안내](https://docs.oracle.com/en/java/javase/17/docs/specs/man/keytool.html)

---

## application.properties 설정 가이드

> **주의:** 아래 표에서 값이 `xxxx`로 표시된 항목은 민감 정보입니다.
> 실제 값은 아래 K8s Secret 안내를 참고하세요.

> [!NOTE] 운영 환경 보안 설정
> 실 서비스에서는 위 민감 항목을 Kubernetes Secret으로 관리합니다.
> application.properties에 직접 기입하지 않고,
> 환경변수 주입 또는 K8s Secret 마운트 방식으로 적용합니다.
> 로컬 개발 시에는 .gitignore에 포함된 별도 로컬 설정 파일을 사용하세요.

### DB / JPA

| 키 | 값 | 비고 |
|----|-----|------|
| `spring.datasource.url` | `jdbc:mariadb://xxxx:xxxx/chatforyou` | 실제 IP/포트 — 민감 |
| `spring.datasource.username` | `xxxx` | DB 계정 — 민감 |
| `spring.datasource.password` | `xxxx` | DB 비밀번호 — 민감 |
| `spring.jpa.hibernate.ddl-auto` | `none` | 스키마 자동 변경 비활성 |
| `spring.jpa.open-in-view` | `false` | |

### 서버 / SSL

| 키 | 값 | 비고 |
|----|-----|------|
| `server.port` | `8443` | SSL 포트 |
| `server.ssl.enabled` | `true` | |
| `server.ssl.key-store` | `classpath:keystore/<생성된 파일>.p12` | 개발자별 로컬 생성물, Git 무시 |
| `server.ssl.key-store-type` | `PKCS12` | |
| `server.ssl.key-alias` | `<keytool에서 확인한 alias>` | 생성 결과의 실제 alias |
| `server.ssl.key-store-password` | `<로컬 키 비밀번호>` | 로컬 설정에만 입력, 문서·커밋 금지 |
| `server.servlet.session.tracking-modes` | `cookie` | jsessionid URL 노출 방지 |
| `server.forward-headers-strategy` | `native` | X-Forwarded 헤더 처리 |

### WebSocket / WebRTC

| 키 | 값 | 비고 |
|----|-----|------|
| `server.socket.async-timeout` | `25000` | WebSocket async timeout (ms) |
| `server.rtc.async-timeout` | `3600000` | WebRTC async timeout (ms) |
| `server.rtc.session-idle-timeout` | `3600000` | 세션 유휴 timeout (ms) |
| `kms.url` | `ws://xxxx:38088/kurento` | Kurento Media Server — 민감 |

### TURN 서버

| 키 | 값 | 비고 |
|----|-----|------|
| `turn.server.urls` | `turn:xxxx:33488` | TURN 서버 IP — 민감 |
| `turn.server.username` | `xxxx` | TURN 자격증명 — 민감 |
| `turn.server.credential` | `xxxx` | TURN 자격증명 — 민감 |

### JWT

| 키 | 값 | 비고 |
|----|-----|------|
| `jwt.token_secret_key` | `xxxx` | JWT 서명 키 — 민감 |
| `jwt.room.secret` | `xxxx` | 방 토큰 서명 키 — 민감 |
| `jwt.room.expire-ms` | `3600000` | 방 토큰 만료 시간 (ms) |

### 채팅방

| 키 | 값 | 비고 |
|----|-----|------|
| `chatforyou.room.max_user_count` | `6` | 방 최대 인원 |

### 녹화

| 키 | 값 | 비고 |
|----|-----|------|
| `recording.ext` | `mp4` | 녹화 파일 형식 |
| `recording.url-expire.minutes` | `60` | presigned URL 유효 시간 (분) |
| `recording.upload.max-retries` | `3` | 업로드 최대 재시도 횟수 |
| `recording.upload.retry-delay-ms` | `3000` | 재시도 간격 (ms) |
| `recording.auto-stop-minutes` | `1` | 녹화 자동 종료 시간 (분) |
| `spring.thread.bound.multi` | `2` | I/O bound 스레드 배수 |

### MinIO

| 키 | 값 | 비고 |
|----|-----|------|
| `minio.access.key` | `xxxx` | MinIO 접근 키 — 민감 |
| `minio.access.secret` | `xxxx` | MinIO 시크릿 키 — 민감 |
| `minio.external-url` | `https://xxxx` | MinIO 외부 도메인 — 민감 |
| `minio.bucket-name` | `chatforyou-storage` | 파일 공유 버킷 |
| `minio.recording-bucket-name` | `chatforyou-recording-storage` | 녹화 버킷 |

### 파일 업로드

| 키 | 값 | 비고 |
|----|-----|------|
| `spring.servlet.multipart.enabled` | `true` | |
| `spring.servlet.multipart.maxFileSize` | `10MB` | |
| `spring.servlet.multipart.maxRequestSize` | `10MB` | |
| `allowed.file_extension` | `png, jpg, jpeg, gif` | 허용 파일 확장자 |

### Redis

| 키 | 값 | 비고 |
|----|-----|------|
| `spring.data.redis.host` | `xxxx` | Redis 서버 IP — 민감 |
| `spring.data.redis.master.port` | `30678` | Redis master NodePort |
| `spring.data.redis.slave.port` | `30679` | Redis slave NodePort |
| `spring.data.redis.password` | `xxxx` | Redis 비밀번호 — 민감 |
| `spring.cache.type` | `redis` | |

### Kafka

| 키 | 값 | 비고 |
|----|-----|------|
| `spring.kafka.bootstrap-servers` | `xxxx:30092,xxxx:30093,xxxx:30094` | Kafka broker IP — 민감 |
| `spring.kafka.consumer.group-id` | `chatforyou-consumer-group` | |

### Actuator / 접근 제어

| 키 | 값 | 비고 |
|----|-----|------|
| `management.endpoints.web.exposure.include` | `*` | actuator 노출 (내부망으로 제한됨) |
| `endpoint.allowed_subnet` | `192.168.0.0/24, 10.244.0.0/24, ...` | actuator 허용 서브넷 |
| `endpoint.allowed_ip_addresses` | `127.0.0.1, ::1` | actuator 허용 IP |

### 개발 도구

| 키 | 값 | 비고 |
|----|-----|------|
| `spring.devtools.livereload.enabled` | `true` | 로컬 개발용 Live Reload |
| `spring.thymeleaf.cache` | `false` | 템플릿 캐시 비활성 (개발용) |

### CatchMind Python API

| 키 | 값 | 비고 |
|----|-----|------|
| `catchmind.python.api.url` | `http://xxxx:8000` | Python API 서버 IP — 민감 |
| `catchmind.python.api.titles` | `/game_titles` | 게임 제목 목록 경로 |
| `catchmind.python.api.subjects` | `/game_subjects` | 게임 주제 목록 경로 |

---

## 관련 문서

| 문서 | 설명 |
|------|------|
| [WEBRTC_ROOM_LIFECYCLE.md](./WEBRTC_ROOM_LIFECYCLE.md) | WebRTC/Kurento 방 생명주기 상태 전이 명세 |
| [ROOM_ROUTING_FLOW.md](./ROOM_ROUTING_FLOW.md) | 다중 인스턴스 방 라우팅 플로우 |
| [RECORDING_FLOW.md](./RECORDING_FLOW.md) | 녹화 시스템 아키텍처 및 플로우 |
| [ZERO_DOWNTIME_DEPLOY_FLOW.md](./ZERO_DOWNTIME_DEPLOY_FLOW.md) | K8s Rolling Update 무중단 배포 복구 플로우 |
