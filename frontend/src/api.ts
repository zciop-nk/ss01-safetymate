import type {
  Approval, ApprovalDetail, CatalogItem, EvidenceRow, Me, OutboxItem, Profile, Ready, Report, RunDetail, RunEvent, RunSummary,
  SubmitResult, WorkspaceFile,
} from "./types";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const BASE = "/api";

async function request<T>(path: string, user: string | null, init: RequestInit = {}, text = false): Promise<T> {
  const headers = new Headers(init.headers);
  if (user) headers.set("X-User-Id", user);
  if (init.body) headers.set("Content-Type", "application/json");
  const res = await fetch(BASE + path, { ...init, headers });
  if (!res.ok) {
    let code = "HTTP_" + res.status;
    let message = res.statusText || "요청에 실패했습니다.";
    try {
      const body = await res.json();
      if (body?.error) {
        code = body.error.code ?? code;
        message = body.error.message ?? message;
      }
    } catch {
      /* 본문이 JSON이 아님 */
    }
    throw new ApiError(res.status, code, message);
  }
  return (text ? res.text() : res.json()) as Promise<T>;
}

export const api = {
  ready: () => request<Ready>("/ready", null),
  profiles: () => request<Profile[]>("/profiles", null),
  me: (u: string) => request<Me>("/me", u),
  catalog: () => request<CatalogItem[]>("/events/catalog", null),
  replay: (u: string, file: string) =>
    request<SubmitResult>("/events/replay", u, { method: "POST", body: JSON.stringify({ file }) }),
  runs: (u: string) => request<RunSummary[]>("/runs", u),
  run: (u: string, id: string) => request<RunDetail>(`/runs/${encodeURIComponent(id)}`, u),
  runEvents: (u: string, id: string, after = 0) =>
    request<RunEvent[]>(`/runs/${encodeURIComponent(id)}/events?after=${after}`, u),
  evidence: (u: string, id: string) => request<EvidenceRow[]>(`/runs/${encodeURIComponent(id)}/evidence`, u),
  files: (u: string, id: string) => request<WorkspaceFile[]>(`/runs/${encodeURIComponent(id)}/files`, u),
  file: (u: string, id: string, name: string) =>
    request<string>(`/runs/${encodeURIComponent(id)}/files/${encodeURIComponent(name)}`, u, {}, true),
  report: (u: string, id: string) => request<Report>(`/runs/${encodeURIComponent(id)}/report`, u),
  approvals: (u: string, status?: string) =>
    request<Approval[]>("/approvals" + (status ? `?status=${encodeURIComponent(status)}` : ""), u),
  approval: (u: string, approvalId: string) =>
    request<ApprovalDetail>(`/approvals/${encodeURIComponent(approvalId)}`, u),
  lookupApproval: (u: string, ref: string) =>
    request<{ approval_id: string }>(`/approvals/lookup/${encodeURIComponent(ref.trim().toUpperCase())}`, u),
  approve: (u: string, approvalId: string, comment?: string, pin?: string) =>
    request<{ status: string }>(`/approvals/${encodeURIComponent(approvalId)}/approve`, u,
      { method: "POST", body: JSON.stringify({ comment: comment || null }), headers: pin ? { "X-Approver-Pin": pin } : {} }),
  reject: (u: string, approvalId: string, comment?: string, pin?: string) =>
    request<{ status: string }>(`/approvals/${encodeURIComponent(approvalId)}/reject`, u,
      { method: "POST", body: JSON.stringify({ comment: comment || null }), headers: pin ? { "X-Approver-Pin": pin } : {} }),
  outbox: (u: string) => request<OutboxItem[]>("/outbox", u),
};

export const streamUrl = (u: string, id: string, after = 0) =>
  `${BASE}/runs/${encodeURIComponent(id)}/stream?user=${encodeURIComponent(u)}&after=${after}`;

export const downloadUrl = (u: string, id: string) =>
  `${BASE}/runs/${encodeURIComponent(id)}/report/download?user=${encodeURIComponent(u)}`;

const ERROR_COPY: Record<string, string> = {
  INDEX_NOT_READY: "검색에 필요한 안전자료가 준비되지 않았어요. 자료 색인 상태를 확인해 주세요.",
  ALREADY_DECIDED: "이미 처리된 요청이에요. 최신 요청 상태를 확인해 주세요.",
  APPROVER_PIN_REQUIRED: "승인 확인 번호가 필요해요.",
  STALE_VERSION: "새로운 사건 버전이 있어요. 최신 내용을 먼저 확인해 주세요.",
  NOT_FOUND: "요청한 정보를 찾을 수 없어요. 사업장과 요청 번호를 확인해 주세요.",
};
export const errorText = (e: unknown) => {
  if (!(e instanceof ApiError)) return "서버에 연결하지 못했어요. 연결 상태와 백엔드 실행 여부를 확인해 주세요.";
  const friendly=ERROR_COPY[e.code] ?? (e.status===403?"이 요청을 처리할 수 없어요. 선택한 사업장과 승인 확인 정보를 확인해 주세요.":e.status===404?"요청한 정보를 찾을 수 없어요.":e.status>=500?"서버에서 요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.":"요청을 처리하지 못했어요. 입력 정보와 최신 상태를 확인해 주세요.");
  return `${friendly}\n---\n${e.message} (${e.code})`;
};
