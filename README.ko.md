# WindWalker Kernel · 로컬 MCP

**다음 주에도 할 일을, 필요할 때 바꿔 쓸 수 있는 앱으로 만드세요.** 한 번 하는 일은 채팅으로도 충분합니다. 반복되는 일은 완료 기준, 기다리는 답, 이미 끝낸 작업을 남겨야 합니다. WindWalker는 그 상태를 이어주고, 업무 기준과 실행 단계는 바꿀 수 있게 합니다. 기존 화면과 기능도 그대로 연결할 수 있습니다.

[에이전트 엔진](https://ww.d-tok.com/s/agent-engine/) · [개발자 문서 프리뷰](https://ww.d-tok.com/s/agent-engine/guide/)

![15초 데모: 앱 정의부터 재개·마감까지](examples/agent-app-builder/teaser.gif)

[브라우저에서 간소화 빌더 체험](https://ww.d-tok.com/s/agent-app-builder-demo/)

첫 업무를 옮긴 뒤 같은 실행기를 다음 앱에 재사용합니다. Mastra·LangGraph와 기능이 겹치지만, 시작점은 기존 앱을 보존한 채 업무 하나를 옮겨 결과를 비교하는 것입니다. 장기 대기와 외부 작업을 위한 Temporal 연동은 후속 설계 항목입니다.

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

[전환 예제](examples/legacy-to-agent)는 기존 보고서 필터·출력 코드를 그대로 어댑터로 두고, 기준과 담당자를 받는 스킬을 추가합니다. 예전 설정에서는 기존 보고서와 동일한 결과를 내고, 기준을 바꾸고 담당자를 비워두면 질문 후 멈췄다가 재시작 후 마감합니다. 기존 UI는 SDK가 반환하는 질문과 결과만 연결하면 됩니다.

```sh
node examples/legacy-to-agent/demo.mjs
```

## 발주 대사 예제

**엑셀과 카톡 답변을 대조해, 확인할 건만 남깁니다.** 호스트가 문맥을 읽어 규칙을 제안하고, 로컬 커널이 실행과 작업 상태를 관리합니다.

![15초 데모: 거래처 회신을 대조하고 예외 검토 후 마감](demo.gif)

*합성 발주 자료를 실제 MCP로 실행한 결과를 15초로 재구성했습니다.*

| 발주 | 결과 |
| --- | --- |
| ORDER-03: 50개 전량 금요일 입고 | 예시 규칙에 따라 자동 확정 |
| ORDER-01: 100개 중 80개만 이번 주 배송 | 원문 근거와 함께 검토 |
| ORDER-02: 회신 없음 | 검토 후 보류하면 최종 결과에서 제외 |

호스트 없이 확인하려면 저장소에서 `npm ci` 후 `node examples/demo.mjs`를 실행하세요. [설치·설정 JSON과 복사용 프롬프트](README.md#connect-in-five-minutes) · [발주 샘플](examples/sample-orders.csv)

**v0.2 범용 실행기:** 발주·경비·면접 일정 조율을 같은 `ww_plan → ww_run → ww_review → ww_finalize`로 실행합니다. 새 업무는 `SKILL.md`(호스트 해석 지침)와 `manifest.json`(필드·타입)만 추가하면 기존 연산 범위 안에서 붙일 수 있습니다. 실행별 규칙은 호스트가 목표와 근거를 읽어 JSON으로 제안하고, 커널은 검증·예외 분리·승인·마감을 담당합니다. [도구 계약](README.md#generic-runtime) · [합성 예제](examples/generic-cases.json)

공유 갤러리·텔레메트리·원격 실행은 포함하지 않습니다. 아래 발주 CSV 경로는 기존 호환용입니다.

## 연결 후 첫 실행

저장소를 복제하고 Node.js 22.13+에서 `npm ci`를 실행한 뒤, 같은 디렉터리에서 사용할 호스트 하나를 등록합니다. 자동으로 검색 목록에 뜨는 것이 아니라, 등록한 환경에 도구가 표시됩니다.

```sh
# Codex CLI
codex mcp add windwalker -- node "$PWD/mcp.mjs"
codex mcp list

# Claude Code
claude mcp add --transport stdio --scope local windwalker -- node "$PWD/mcp.mjs"
claude mcp list
```

새 세션에서 이렇게 요청합니다. **“`skills/expense-close`와 `examples/generic-cases.json`의 경비 예제를 읽고 WindWalker MCP로 실행해줘. 상한 3000에서 검토 행을 보여주고, 이 합성 예제에서만 상한을 4000으로 바꿔 다시 실행한 뒤 확정해줘.”**

예상 흐름: **영수증 3400 → 상한 3000이라 검토 → 상한 4000으로 재계획 → 동일 입력으로 마감 → 확정 JSON**. 상한을 유지하고 사람이 예외를 처리하는 경우, [승인 파일 형식과 실행 도식](README.md#first-run-try-an-expense-close)을 참조하세요.

발주표와 거래처 회신을 대조하고, 판단이 필요한 건만 남긴 뒤 확정 CSV를 만듭니다. MCP를 재시작해도 작업 상태를 이어갑니다.

Node.js 22.13+에서 `npm ci`, `npm test`를 실행합니다. MCP 호스트의 명령에 `node`, 인수에 `mcp.mjs` 절대 경로를 지정합니다. 별도 저장소를 쓰려면 `WW_KERNEL_DIR`에 절대 경로를 지정합니다. `npm pack`으로 로컬 tarball을 만들어 npx 경로도 검증할 수 있습니다. 원격 MCP와 외부 포털은 이번 범위가 아닙니다.

[샘플](examples/orders.csv)에서 ORDER-01에만 회신을 주고 대조하면 ORDER-02가 미응답으로 남습니다. 사람이 보류한 항목은 최종 CSV에 포함되지 않습니다. 규칙·회신의 구조화는 호스트가 하고, 커널은 규칙과 근거를 검증합니다. 승인 파일은 검토자가 별도로 작성하며, 형식과 권한 경계는 [영문 설명](README.md), 도구 순서는 [SKILL.md](skills/reconcile/SKILL.md)를 참조합니다.
