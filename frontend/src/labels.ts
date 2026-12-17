// 화면 표시용 한국어 레이블. 백엔드 코드값은 그대로 두고 표시만 바꾼다.
export const DECISION_LABEL: Record<string, string> = {
  SILENT: "추가 알림 불필요",
  ACTION: "담당자 검토 필요",
  HOLD: "추가 확인 필요",
};

export const STATUS_LABEL: Record<string, string> = {
  QUEUED: "분석 대기",
  RUNNING: "분석 중",
  WAITING_APPROVAL: "승인 대기",
  COMPLETED: "분석 완료",
  FAILED: "분석 실패",
};

export const APPROVAL_LABEL: Record<string, string> = {
  PENDING_APPROVAL: "승인 대기",
  APPROVED: "승인됨",
  REJECTED: "거절됨",
  EXECUTED: "실습용 기록 완료",
  FAILED: "실행 실패",
  SUPERSEDED: "정정 공지로 종료",
  EXPIRED: "검토 시간 만료",
};

export const REASON_LABEL: Record<string, string> = {
  RELEVANT_NEW_RISK: "사업장과 관련된 새 위험",
  ASSESSMENT_GAP: "기존 평가에 보완할 내용이 있음",
  MATERIAL_CORRECTION: "이벤트 내용의 실질적 정정",
  NOT_RELEVANT: "사업장과 관련성이 낮음",
  DUPLICATE_EVENT: "이미 분석한 사건과 내용이 같음",
  NON_MATERIAL_CHANGE: "기존 판단에 영향을 주는 변경 없음",
  ALREADY_RESOLVED: "이미 해결된 이슈",
  STALE_VERSION: "이전 버전 이벤트",
  ALREADY_COVERED: "기존 평가에 이미 반영됨",
  INSUFFICIENT_EVIDENCE: "근거 부족",
  INSUFFICIENT_INFORMATION: "이벤트 정보 부족",
  CONFLICTING_EVIDENCE: "근거 상충",
  NO_EVIDENCE: "근거 문서 없음",
  CITATION_INVALID: "인용 검증 실패",
  AGENT_INCOMPLETE: "AI가 판단을 완료하지 못함",
  LAW_REFERENCE_UNVERIFIED: "법령 조항이 근거에서 확인되지 않음",
};

export const EVENT_LABEL: Record<string, string> = {
  run_queued: "실행 대기열 등록",
  run_started: "실행 시작",
  plan_updated: "분석 계획 업데이트",
  subagent_started: "담당 AI 작업 시작",
  subagent_completed: "담당 AI 작업 완료",
  tool_started: "자료 확인 작업",
  tool_completed: "자료 확인 완료",
  tool_blocked: "도구 차단",
  evidence_retrieved: "근거 검색",
  file_created: "파일 생성",
  file_updated: "파일 수정",
  report_saved: "보고서 저장",
  decision_made: "판단 확정",
  server_nudge: "분석 결과 보완 요청",
  approval_required: "승인 요청",
  approval_decided: "승인 결정",
  run_resumed: "실행 재개",
  approval_result: "승인 실행 결과",
  run_completed: "실행 완료",
  run_failed: "실행 실패",
};

export const SUBAGENT_LABEL: Record<string, string> = {
  "research-analyst": "자료 조사 (research-analyst)",
  "safety-analyst": "위험 분석 (safety-analyst)",
};

export const label = (map: Record<string, string>, key: string | null | undefined) =>
  key ? map[key] ?? key : "—";

export const fmtTime = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("ko-KR", { hour12: false });
};
