import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { fmtTime } from "../labels";
import type { Approval, OutboxItem } from "../types";
import { ApprovalLookup } from "./ApprovalDetailView";
import { ApprovalBadge, ErrorBox, Loading } from "./Badges";

/** 승인함 + Mock Outbox. Outbox는 승인 후 '발송된 것으로 기록'된 항목이며 실제 외부 전송은 없다. */
export function ApprovalsView({ user, refreshKey, onOpenRun, onOpenDetail }: {
  user: string; refreshKey: number; onOpenRun: (runId: string) => void; onOpenDetail?: (approvalId: string) => void;
}) {
  const [items, setItems] = useState<Approval[] | null>(null);
  const [outbox, setOutbox] = useState<OutboxItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    Promise.all([api.approvals(user), api.outbox(user)]).then(
      ([a, o]) => {
        if (off) return;
        setItems(a);
        setOutbox(o);
        setErr(null);
      },
      (e) => !off && setErr(errorText(e)),
    );
    return () => {
      off = true;
    };
  }, [user, refreshKey]);

  if (err) return <ErrorBox message={err} />;
  if (!items || !outbox) return <Loading />;
  const pending = items.filter(a => a.status === "PENDING_APPROVAL");
  const closed = items.filter(a => a.status !== "PENDING_APPROVAL");
  const rows = (list: Approval[]) => <ul className="approvals review-rows">{list.map(a => <li key={a.approval_id}>
    <div className="review-row-copy"><div className="review-row-state"><ApprovalBadge status={a.status}/><span className="small muted">{a.expires_at && a.status === "PENDING_APPROVAL" ? `검토 기한 ${fmtTime(a.expires_at)}` : fmtTime(a.created_at)}</span></div><h4>{a.action_args?.subject ?? a.action_name}</h4><p className="small muted">{a.request_ref ? `${a.request_ref} · ` : ""}{a.event_id} v{a.event_version}</p></div>
    <div className="review-row-actions">{onOpenDetail && <button className={a.status === "PENDING_APPROVAL" ? "primary-task" : "secondary"} onClick={() => onOpenDetail(a.approval_id)}>{a.status === "PENDING_APPROVAL" ? "요청 검토하기" : "요청 내용 보기"}</button>}{a.run_id && <button className="link" onClick={() => onOpenRun(a.run_id!)}>분석 결과 보기</button>}</div>
  </li>)}</ul>;
  return <div className="review-workspace">
    <div className="review-main"><section className="review-queue" aria-label="승인함"><div className="work-section-header"><h3>검토 대기 <span className="section-count">{pending.length}건</span></h3></div>
      {pending.length ? rows(pending) : <div className="task-empty"><span className="task-empty-icon" aria-hidden="true">✓</span><div><strong>현재 검토 대기 0건</strong><p className="muted">새로운 요청이 도착하면 여기에 표시돼요.</p></div></div>}
    </section>
    <details className="quiet-details archive-disclosure"><summary>처리한 요청 <span className="section-count">{closed.length}건</span></summary>{closed.length ? rows(closed) : <p className="quiet-empty muted">아직 처리한 요청이 없어요.</p>}</details>
    </div><aside className="review-side"><details className="quiet-details archive-disclosure" aria-label="Mock Outbox"><summary>발송 기록 <span className="section-count">{outbox.length}건</span></summary><p className="muted small">실제 이메일이나 Slack으로 보내지 않고 로컬에만 기록해요.</p>{outbox.length ? <ul className="outbox">{outbox.map(o => <li key={o.outbox_id}><strong>{String((o.payload as { subject?: string }).subject ?? o.channel)}</strong><div className="muted small">{o.channel} · {fmtTime(o.created_at)}</div></li>)}</ul> : <p className="quiet-empty muted">아직 발송 기록이 없어요.</p>}</details>
    {onOpenDetail && <details className="quiet-details review-lookup"><summary>요청 번호로 찾기</summary><ApprovalLookup user={user} onFound={onOpenDetail}/></details>}
    </aside>
  </div>;
}
