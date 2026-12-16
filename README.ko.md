# WindWalker Kernel · 로컬 MCP

**v0.2 범용 실행기:** 발주·경비·면접 일정 조율을 같은 `ww_plan → ww_run → ww_review → ww_finalize`로 실행합니다. 새 업무는 `SKILL.md`(호스트 해석 지침)와 `manifest.json`(필드·타입)만 추가하면 기존 연산 범위 안에서 붙일 수 있습니다. 실행별 규칙은 호스트가 목표와 근거를 읽어 JSON으로 제안하고, 커널은 검증·예외 분리·승인·마감을 담당합니다. [도구 계약](README.md#generic-runtime) · [합성 예제](examples/generic-cases.json)

공유 갤러리·텔레메트리·원격 실행은 포함하지 않습니다. 아래 발주 CSV 경로는 기존 호환용입니다.

발주표와 거래처 회신을 대조하고, 판단이 필요한 건만 남긴 뒤 확정 CSV를 만듭니다. MCP를 재시작해도 작업 상태를 이어갑니다.

Node.js 22.13+에서 `npm ci`, `npm test`를 실행합니다. MCP 호스트의 명령에 `node`, 인수에 `mcp.mjs` 절대 경로를 지정합니다. 별도 저장소를 쓰려면 `WW_KERNEL_DIR`에 절대 경로를 지정합니다. `npm pack`으로 로컬 tarball을 만들어 npx 경로도 검증할 수 있습니다. 원격 MCP와 외부 포털은 이번 범위가 아닙니다.

[샘플](examples/orders.csv)에서 ORDER-01에만 회신을 주고 대조하면 ORDER-02가 미응답으로 남습니다. 사람이 보류한 항목은 최종 CSV에 포함되지 않습니다. 규칙·회신의 구조화는 호스트가 하고, 커널은 규칙과 근거를 검증합니다. 승인 파일은 검토자가 별도로 작성하며, 형식과 권한 경계는 [영문 설명](README.md), 도구 순서는 [SKILL.md](skills/reconcile/SKILL.md)를 참조합니다.
