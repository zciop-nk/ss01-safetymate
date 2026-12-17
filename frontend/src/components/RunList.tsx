import { fmtTime, label, REASON_LABEL } from "../labels";
import type { RunSummary } from "../types";
import { ApprovalBadge, DecisionBadge, Empty, ModeBadge, StatusBadge } from "./Badges";

export function RunList({ runs, selected, onSelect }: {
  runs: RunSummary[]; selected: string | null; onSelect: (id: string) => void;
}) {
  if (!runs.length) return <Empty>검토 대기 외에 표시할 기록이 없어요.</Empty>;
  return (
    <ul className="run-list" aria-label="처리 이력">
      {runs.map((r) => (
        <li key={r.run_id}>
          <button
            className={`run-item ${r.status === "WAITING_APPROVAL" ? "run-priority" : ""} ${selected === r.run_id ? "active" : ""}`}
            aria-current={selected === r.run_id ? "true" : undefined}
            onClick={() => onSelect(r.run_id)}
            data-run-id={r.run_id}
          >
            <span className="run-title">{r.title ?? r.event_id}</span>
            <span className="row wrap small">
              <StatusBadge status={r.status} />
              {r.status !== "WAITING_APPROVAL" && <DecisionBadge decision={r.decision} />}
              <ApprovalBadge status={r.approval_status} hidePending={r.status === "WAITING_APPROVAL"} />
              {r.agent_mode === "fixture" && <ModeBadge mode={r.agent_mode} />}
            </span>
            <span className="muted small run-meta">
              {r.status === "WAITING_APPROVAL" && r.reason_code && <span className="run-reason">{label(REASON_LABEL, r.reason_code)}</span>}
              <span>{fmtTime(r.created_at)}</span>
            </span>
            <span className="run-arrow" aria-hidden="true">{r.status === "WAITING_APPROVAL" ? "검토 시작 →" : "→"}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
