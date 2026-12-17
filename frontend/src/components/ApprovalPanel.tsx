import { useState } from "react";
import { api, ApiError, errorText } from "../api";
import { fmtTime } from "../labels";
import type { Approval } from "../types";
import { ApprovalBadge, Empty, ErrorBox } from "./Badges";

/**
 * 승인(HITL). 승인 전에는 어떤 외부 발송도 일어나지 않는다. 승인하면 서버가 에이전트를 재개하고,
 * Mock Outbox(로컬 파일)에만 기록한다. 실제 이메일·Slack은 보내지 않는다.
 */
export function ApprovalPanel({ user, approval, onDecided }: {
  user: string; approval: Approval | null; onDecided: () => void;
}) {
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  // (선택 심화) .env에 SS01_APPROVER_PIN이 있으면 서버가 403 APPROVER_PIN_REQUIRED를 돌려준다 → PIN 칸을 보여 준다.
  const [needPin, setNeedPin] = useState(false);
  const [pin, setPin] = useState("");

  if (!approval) return <Empty>이번 분석에는 승인 요청이 없습니다. 담당자 검토가 필요한 경우 요청이 생성돼요.</Empty>;
  const pending = approval.status === "PENDING_APPROVAL";
  const args = approval.action_args ?? {};

  const decide = async (approve: boolean) => {
    setBusy(true);
    setErr(null);
    try {
      await (approve ? api.approve : api.reject)(user, approval.approval_id, comment.trim() || undefined, pin || undefined);
      onDecided();
    } catch (e) {
      if (e instanceof ApiError && e.code === "APPROVER_PIN_REQUIRED") setNeedPin(true);
      setErr(errorText(e));
      onDecided(); // 다른 창에서 먼저 결정했을 수 있으므로 상태를 다시 읽는다
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="approval" aria-label="승인 요청">
      <p>
        <ApprovalBadge status={approval.status} /> <span className="muted small">요청 {fmtTime(approval.created_at)}</span>
        {approval.decided_at && <span className="muted small"> · 결정 {fmtTime(approval.decided_at)}</span>}
        {approval.executed_at && <span className="muted small"> · 실행 {fmtTime(approval.executed_at)}</span>}
      </p>
      <div className="decision-heading"><h3>승인 후 남길 기록</h3><p className="muted small">실제로 전송되지 않음 · 실습용 기록</p></div>
      <div className="send-preview"><p className="source-eyebrow">{args.channel === "mock_email" || args.channel === "email" ? "이메일 형식 · 실습" : args.channel === "slack" || args.channel === "mock_slack" ? "Slack 형식 · 실습" : "실습용 전달 내용"}</p><h4>{args.subject || "제목 없음"}</h4><pre className="preview">{args.message ?? ""}</pre></div>
      <details className="quiet-details"><summary>발송 기록 상세</summary><dl className="kv">
        <dt>작업</dt>
        <dd>
          {approval.action_name} <span className="muted small">(Mock 발송)</span>
        </dd>
        <dt>채널</dt>
        <dd>{args.channel ?? "—"}</dd>
        {approval.comment && (
          <>
            <dt>검토 의견</dt>
            <dd>{approval.comment}</dd>
          </>
        )}
      </dl></details>
      {pending ? (
        <div className="approval-actions">
          <h3>담당자 결정</h3>
          <p className="muted small">승인은 실습용 기록을 남기는 결정이에요. 현장 조치 확정은 아니에요.</p>
          <label className="small" htmlFor="approval-comment">
            검토 의견(선택, 500자 이내)
          </label>
          <textarea
            id="approval-comment"
            maxLength={500}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="예: 내일 아침 작업 전 비계 점검 후 공유"
          />
          {needPin && (
            <>
              <label className="small" htmlFor="approval-pin">승인 확인 PIN</label>
              <input id="approval-pin" type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} />
            </>
          )}
          <div className="row decision-buttons">
            <button className="primary-task" disabled={busy} onClick={() => decide(true)}>
              승인하고 기록 남기기
            </button>
            <button disabled={busy} className="danger" onClick={() => decide(false)}>
              요청 거절
            </button>
          </div>
        </div>
      ) : (
        <p className="muted small">이미 처리된 요청이에요. 다시 승인하거나 거절할 수 없어요.</p>
      )}
      <ErrorBox message={err} />
    </section>
  );
}
