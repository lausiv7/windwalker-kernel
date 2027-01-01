# WindWalker Kernel · 로컬 MCP

**다음 주에도 할 일을, 필요할 때 바꿔 쓸 수 있는 앱으로 만드세요.** 한 번 하는 일은 채팅으로도 충분합니다. 반복되는 일은 완료 기준, 기다리는 답, 이미 끝낸 작업을 남겨야 합니다. WindWalker는 그 상태를 이어주고, 업무 기준과 실행 단계는 바꿀 수 있게 합니다. 기존 화면과 기능도 그대로 연결할 수 있습니다.

[에이전트 엔진](https://ww.d-tok.com/s/agent-engine/) · [개발자 문서 프리뷰](https://ww.d-tok.com/s/agent-engine/guide/)

## 목차

- [팀 인수인계 앱 실행](#run-local)
- [기존 업무를 에이전트형으로 전환](#기존-앱의-업무를-에이전트형으로-전환)
- [커머스 연동과 도입 로드맵](#commerce-roadmap)
- [SDK와 로컬 MCP](#sdk와-로컬-mcp의-범위)
- [HTTP API·MCP 브라우저 예제](#interface-demo)
- [고급 MCP 도구](#고급-mcp-도구)

![15초 데모: 앱 정의부터 재개·마감까지](examples/agent-app-builder/teaser.gif)

[브라우저에서 간소화 빌더 체험](https://ww.d-tok.com/s/agent-app-builder-demo/)

Mastra·LangGraph도 기존 함수를 연결해 워크플로를 만들 수 있습니다. WindWalker는 [기존 업무 하나를 옮기는 예제](#기존-앱의-업무를-에이전트형으로-전환)부터 시작합니다. 기존 함수·화면을 유지하고, 같은 입력으로 두 버전의 결과가 일치하는지 확인한 뒤 다음 업무로 확장합니다. 장기 대기와 외부 작업을 위한 Temporal 연동은 후속 설계 항목입니다.

```mermaid
flowchart LR
    H[Claude Code 또는 Codex] -->|MCP로 시작 코드 생성| S[업무 스킬]
    D[개발자] --> S
    S --> R[WindWalker SDK]
    T[내 기능을 연결한 도구 어댑터] --> R
    U[내 제품 화면] <-->|진행 상태, 질문, 결과| R
    R <--> C[(로컬 체크포인트)]
```

```mermaid
sequenceDiagram
    actor U as 사용자
    participant A as 제품 화면
    participant E as WindWalker SDK
    participant L as 로컬 상태
    U->>A: 팀 업데이트 입력
    A->>E: 스킬 실행
    E->>L: 진행 상태와 질문 저장
    E-->>A: 담당자를 물음
    Note over A,L: 종료 후 다시 열기
    A->>E: 같은 실행 ID로 재개
    E->>L: 저장 상태 복원
    U->>A: 담당자 답변
    A->>E: 이어서 실행
    E-->>A: 완성된 인수인계 문서
```

<a name="run-local"></a>

## 팀 인수인계 앱 실행

```sh
git clone https://github.com/lausiv7/windwalker-kernel.git
cd windwalker-kernel
npm ci
node examples/team-close/local-app.mjs
```

`http://127.0.0.1:4317`에서 팀 인수인계 앱을 시작합니다. 담당자를 묻는 화면에서 서버를 끄고 같은 명령으로 재시작하세요. 다시 열면 질문이 복원되고, 답하면 최종 문서가 나옵니다. **Switch to compact format**과 **Restore original format**으로 스킬 변경과 복구도 확인할 수 있습니다.

![로컬에서 재개하고 마감한 팀 인수인계 앱](examples/team-close/demo-completed.png)

Claude Code·Codex로 만들 때는 MCP의 `app_scaffold`가 스킬 검증과 시작 파일 생성을 돕습니다. 직접 붙일 때는 `windwalker-kernel/app-sdk`를 가져와 자기 UI에 상태·질문·결과를 연결합니다. 프롬프트는 요구를 설명하고, MCP는 도구를 연결하고, SDK가 실제 앱을 실행합니다. [등록 방법](README.md#connect-in-five-minutes) · [팀 마감 앱 코드](examples/team-close/local-app.mjs)

**1회성 작업은 채팅으로, 다시 돌아오는 일은 스킬로.** 에이전트 앱에 남기는 건 고정된 업무 순서가 아니라, 무엇을 완료라고 볼지와 중간에 어디까지 처리했는지입니다. 기준과 단계는 새 요구에 맞게 바꿀 수 있습니다.

- **MCP를 쓰는 경우:** `app_scaffold`로 `app.mjs`와 `skill.json`을 받고, 자기 프로젝트에 도구를 연결해 실행합니다. [복사용 요청과 검증 명령](README.md#two-paths-to-the-same-local-runtime)
- **SDK를 직접 쓰는 경우:** 옆 프로젝트에서 커널 체크아웃을 `npm install ../windwalker-kernel`로 붙이고 `createAppRuntime`을 호출합니다. [실제 웹 UI 연결 코드](examples/team-close/local-app.mjs)

## 다른 활용 예제

**주간 보고의 업무 단계 변경:** `node examples/weekly-report/demo.mjs`를 실행하면, 첫 집계 후 메모 조회와 담당자 질문 단계가 추가되고, 실행기를 다시 연 뒤 답변을 받아 보고서를 완료합니다. 실제 호출 횟수로 기존 집계가 한 번만 실행됐는지 검사합니다. 계획은 검증용으로 미리 제공했습니다.

### 응용 예제: 내 제품에서 에이전트 앱 빌더 제공하기

[간소화 빌더](https://ww.d-tok.com/s/agent-app-builder-demo/)에서 목표·질문·출력 형식을 바꾸고, 결과를 실행해 보세요. `skill.json`을 내려받아 [로컬 SDK 예제](examples/team-close)에 붙일 수 있습니다. 웹 데모는 브라우저에서 미리보기와 재개가 되고, 로컬 예제는 SDK·SQLite로 실행합니다.

![왼쪽에서 스킬을 정의하고 오른쪽에서 앱을 실행](examples/agent-app-builder/demo.png)

### 기존 앱의 업무를 에이전트형으로 전환

**로컬 예제는 실행할 수 있으며, 범용 전환 지원은 구현 중입니다.** 임의의 기존 앱을 자동 변환하는 기능은 아닙니다.

![전환 아키텍처: 기존 경로를 유지하고, 스킬 실행을 추가한 뒤 결과를 비교](examples/legacy-to-agent/architecture.svg)

[전환 예제](examples/legacy-to-agent)는 기존 보고서 필터·출력 코드를 그대로 어댑터로 두고, 기준과 담당자를 받는 스킬을 추가합니다. 예전 설정에서는 기존 보고서와 동일한 결과를 내고, 기준을 바꾸고 담당자를 비워두면 질문 후 멈췄다가 재시작 후 마감합니다. 기존 UI는 SDK가 반환하는 질문과 결과만 연결하면 됩니다.

```sh
node examples/legacy-to-agent/demo.mjs
```


<a name="commerce-roadmap"></a>

## 커머스 업무: 화면은 그대로, 검증한 업무는 재사용

공급사 주문 회신 검토처럼 팀이 이미 하는 일 하나부터 붙이세요. 기존 자료를 주문·품목·수량처럼 버전이 있는 공통 커머스 구조로 매핑하고, 그 입력으로 업무 스킬을 실행합니다. 근거와 검토 대기, 결과를 어떻게 보여줄지는 개발자의 앱이 결정합니다. 파일 양식을 바꾸거나 연결을 추가할 때마다 업무 로직까지 다시 만들 필요는 없습니다.

`내 파일·API → 입력 어댑터 → 공통 커머스 계약 → 업무 실행·검토 → 내 화면`

공통 계약은 서로 다른 시스템을 연결하기 위한 것이지, 데이터 소유권을 넘기는 계약이 아닙니다. 로컬 예제는 사용자 환경에서 실행되며 원본 자료를 업로드하지 않습니다. 다른 상점에 업무 템플릿을 공유할 때는 입력 조건·규칙·샘플을 전달하고, 각 상점은 자기 자료를 넣고 자기 작업을 승인합니다.

| 도입 단계 | 개발자가 할 수 있는 일 |
| --- | --- |
| **1 · 로컬 업무 — 현재 프리뷰** | 파일이나 JSON 샘플로 업무 한 가지를 검증합니다. 공개 SDK와 로컬 MCP 예제로 실행·검토·결과 표시를 확인할 수 있습니다. |
| **2 · 기존 시스템 연결 — 계획** | 지원하는 상점 API를 같은 계약의 입력으로 추가합니다. 업무 로직은 유지하면서 알림 접점을 붙입니다. |
| **3 · 연동 경로 확대 — 계획** | 일부 커머스 도구를 추가 API·MCP 연결 방식으로 제공합니다. WebMCP는 별도로 검토합니다. 현재 로컬 stdio 예제와는 다른 범위입니다. |
| **4 · 여러 상점에서 재사용 — 계획** | 상점별 매핑과 정책을 적용해 같은 업무를 재사용하고, 필요할 때 팀 검토를 추가합니다. |

아래 **HTTP API·MCP 브라우저 예제**에서 합성 주문 하나를 두 경로로 실행해, 연동 방식이 달라도 업무 결과가 같은지 직접 확인할 수 있습니다.

## SDK와 로컬 MCP의 범위

- **앱 API:** JavaScript SDK를 앱 안에서 호출해 등록한 함수, 중간 질문, 체크포인트와 결과를 연결합니다. 샘플의 로컬 HTTP 경로는 연동 예제이며 호스팅 공개 API가 아닙니다.
- **로컬 MCP:** `node mcp.mjs`를 stdio로 실행합니다. `app_scaffold`는 SDK 시작 파일을 만들고, 고급 `ww_*` 도구는 매니페스트 기반 업무를 자체 SQLite에 실행합니다.
- **재현:** Node.js 22.13+에서 `npm ci`, `npm test`를 실행합니다. 실제 stdio, 외부 앱에서의 실행, 재시작·재개, 승인 확인, 로컬 출력을 합성 자료로 검증합니다.

셀러 데스크는 별도 브라우저 실행기와 IndexedDB를 사용합니다. 커머스 공통 JSON 계약과 업무 스킬 팩은 별도 연동 범위이며, 이 저장소가 셀러 데스크의 원격 API·MCP·WebMCP 접점을 제공하는 것은 아닙니다.

<a name="interface-demo"></a>

### HTTP API·MCP 브라우저 예제

`npm ci` 후 `node examples/local-interfaces/demo.mjs`를 실행하고 `http://127.0.0.1:4327`을 엽니다. 같은 주문 마감 매니페스트와 합성 자료로 두 버튼을 실행합니다. 허용 오차 0이면 검토 대기, 2이면 두 경로 모두 98개를 로컬 결과로 반환합니다.

![로컬 HTTP API 실제 실행](examples/local-interfaces/http.png)

![로컬 stdio MCP 실제 실행](examples/local-interfaces/mcp.png)

개발자는 자기 UI를 만들고 SDK 상태 또는 MCP 결과를 그 화면에 표시합니다. 이 예제는 API 키 없이 로컬에서 동작하며, 운영 계정·클라우드 스냅샷·LLM은 연결하지 않습니다.

## 고급 MCP 도구

발주 대사·경비 마감·승인 파일·기존 CSV 도구는 [고급 MCP 가이드](ADVANCED-MCP.md)에 따로 정리했습니다. 앱을 만들고 실행하는 기본 경로에는 이 설정이 필요하지 않습니다.
