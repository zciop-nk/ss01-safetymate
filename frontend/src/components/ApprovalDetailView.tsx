import { useCallback, useEffect, useState } from "react";
import { api, ApiError, errorText } from "../api";
import { fmtTime, label, REASON_LABEL, DECISION_LABEL } from "../labels";
import type { ApprovalDetail } from "../types";
import { ApprovalBadge, Empty, ErrorBox, Loading } from "./Badges";
import { EventVersionComparison } from "./ReviewComparison";
import { ReviewDocument } from "./ReviewDocument";

const NOTIFY_LABEL: Record<string, string> = {
  PREVIEW: "미리보기만 생성(외부 발송 없음)",
  SENT: "Slack 채널 게시 요청 성공(개인 기기 수신은 별도 확인)",
  FAILED: "알림 실패 — 이 화면에서 그대로 처리할 수 있습니다",
  UNKNOWN: "전송 결과 불명 — 채널을 확인한 뒤 다시 보내기",
  PENDING: "알림 준비 중",
  SKIPPED: "알림 끔",
};

/**
 * 승인 상세(/approvals/{요청 ID}). Slack 알림 링크·요청 번호 조회로 연다.
 * - 열기·새로고침·미리보기는 GET만 부른다 → 상태가 바뀌지 않는다.
 * - 본인 요청만 보인다. 없는 요청·타인 요청은 '찾을 수 없음'이며 다른(최근) 요청으로 바꿔 보여 주지 않는다.
 * - 승인·거절은 아래 버튼의 명시적 POST로만 한다. 서버가 소유자·대기 상태·만료·최신 정정을 다시 확인한다.
 */
export function ApprovalDetailView({ user, approvalId, onOpenRun, onClose }: {
  user: string; approvalId: string; onOpenRun: (runId: string) => void; onClose: () => void;
}) {
  const [d, setD] = useState<ApprovalDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [comment, setComment] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const load = useCallback(() => {
    api.approval(user, approvalId).then(
      (r) => {
        setD(r);
        setErr(null);
        setNotFound(false);
      },
      (e) => {
        if (e instanceof ApiError && e.status === 404) setNotFound(true);
        else setErr(errorText(e));
      },
    );
  }, [user, approvalId]);

  useEffect(load, [load]);

  if (notFound)
    return (
      <Empty>
        <h2>검토 요청을 찾을 수 없어요</h2>
        <p>선택한 사업장에 해당 요청이 없거나 더 이상 존재하지 않는 요청이에요. 사업장과 요청 번호를 확인해 주세요.</p>
        <p className="muted small">다른 요청으로 자동 이동하지 않아요.</p>
        <button className="link" onClick={onClose}>검토 요청으로</button>
      </Empty>
    );
  if (err) return <ErrorBox message={err} />;
  if (!d) return <Loading />;

  const a = d.approval;
  const pending = a.status === "PENDING_APPROVAL";
  const canDecide = pending && d.validity.ok;
  const decide = async (approve: boolean) => {
    setBusy(true);
    setActionErr(null);
    try {
      await (approve ? api.approve : api.reject)(user, a.approval_id, comment.trim() || undefined, pin || undefined);
    } catch (e) {
      setActionErr(errorText(e));
    } finally {
      setBusy(false);
      load(); // 결정 결과(또는 다른 창에서 먼저 결정된 상태)를 다시 읽는다
    }
  };

  return (
    <section className="card approval-detail" aria-label="승인 상세" data-testid="approval-detail">
      <p className="muted small">
        <button className="link" onClick={onClose}>← 검토 요청</button>
      </p>
      <h2>
        검토 요청 {a.request_ref} <ApprovalBadge status={a.status} />
      </h2>
      <nav className="review-route" aria-label="검토할 내용">
        <a href="#review-case"><span>01</span> 사건과 판단</a><a href="#review-report"><span>02</span> 보고서와 근거</a><a href="#review-send"><span>03</span> 전달 내용과 결정</a>
      </nav>
      <section className="approval-case" id="review-case"><p className="source-eyebrow">검토 대상 사건</p><h3>{d.event.title ?? "사건명 미확인"}</h3>{d.event.summary && <p>{d.event.summary}</p>}
        <div className="review-judgment"><div><p className="source-eyebrow">AI 판단</p><h4>{label(DECISION_LABEL, d.run?.decision)}</h4><p>{label(REASON_LABEL, d.run?.reason_code ?? null)}</p></div><div><p className="source-eyebrow">판단 이유</p><p>{d.run?.decision_json?.reason_summary ?? "저장된 판단 요약이 없어요. 보고서와 근거를 확인해 주세요."}</p></div></div>
        {d.latest_event_version && d.latest_event_version !== d.event.version ? <p className="state-msg warn">검토 대상은 v{d.event.version}이고 최신 수신 버전은 v{d.latest_event_version}이에요. 정정 내용을 확인해 주세요.</p> : null}
        <details className="quiet-details"><summary>사건 및 요청 상세 정보</summary><dl className="kv">
          <dt>사업장 ID</dt><dd>{user}</dd><dt>사건 번호</dt><dd>{d.event.event_id} · v{d.event.version}</dd><dt>위험 유형</dt><dd>{(d.event.hazard_types ?? []).join(", ") || "—"}</dd>
        </dl></details>
      </section>
      {d.event.event_id && d.event.version && (d.run?.run_id ?? a.run_id) && <EventVersionComparison key={`${user}:${d.run?.run_id ?? a.run_id}`} user={user} eventId={d.event.event_id} version={d.event.version} runId={(d.run?.run_id ?? a.run_id)!}/>}
      <section id="review-report" className="approval-report">{d.report ? <ReviewDocument key={`${user}:${d.run?.run_id ?? a.run_id}`} user={user} runId={d.run?.run_id ?? a.run_id} markdown={d.report.markdown} validation={d.report.validation}/> : <Empty>아직 작성된 보고서가 없어요.</Empty>}</section>
      <section id="review-send" className="review-send"><div className="decision-return"><a href="#review-report">↑ 보고서와 근거로 돌아가기</a></div><h3>승인 후 남길 기록</h3><p className="muted small">실제 메시지를 보내지 않아요. 아래 내용을 실습용 발송 기록으로 남겨요.</p>
        <div className="send-preview"><p className="source-eyebrow">{a.action_args?.channel === "mock_email" || a.action_args?.channel === "email" ? "이메일 형식 · 실습" : a.action_args?.channel === "slack" || a.action_args?.channel === "mock_slack" ? "Slack 형식 · 실습" : "실습용 전달 내용"}</p><h4>{a.action_args?.subject || "제목 없음"}</h4><pre className="preview">{a.action_args?.message ?? ""}</pre></div>
        <dl className="kv review-validity"><dt>검토 가능 시간</dt><dd data-testid="approval-expiry">요청 {fmtTime(a.created_at)} · 만료 {a.expires_at ? fmtTime(a.expires_at) : "—"}</dd><dt>요청 상태</dt><dd data-testid="approval-validity" className={d.validity.ok ? "" : "warn"}>{d.validity.message}</dd></dl>
        <details className="quiet-details"><summary>알림 및 처리 상세</summary><dl className="kv"><dt>채널 코드</dt><dd>{a.action_args?.channel ?? "—"}</dd><dt>검토 요청 알림</dt><dd data-testid="approval-notification">{d.notification ? `${NOTIFY_LABEL[d.notification.status] ?? d.notification.status} (${d.notification.mode})` : "알림 기록 없음"}</dd>{a.comment && <><dt>검토 의견</dt><dd>{a.comment}</dd></>}</dl></details>
      </section>
      {canDecide ? (
        <div className="approval-actions">
          <h3>담당자 결정</h3><p className="muted small">승인하면 실습용 발송 기록만 남겨요. 실제 메시지 발송이나 현장 조치 확정은 아니에요.</p>
          <label className="small" htmlFor="detail-comment">검토 의견(선택, 500자 이내)</label>
          <textarea id="detail-comment" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
          {d.approver_pin_required && (
            <>
              <label className="small" htmlFor="detail-pin">승인 확인 PIN</label>
              <input id="detail-pin" type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} />
            </>
          )}
          <div className="row decision-buttons">
            <button className="primary-task" disabled={busy} onClick={() => decide(true)}>승인하고 기록 남기기</button>
            <button disabled={busy} className="danger" onClick={() => decide(false)}>요청 거절</button>
          </div>
        </div>
      ) : (
        <p className="muted small" data-testid="approval-closed">
          {pending ? "지금은 승인할 수 없어요. 위 요청 상태를 확인해 주세요." : "이미 처리된 요청이에요. 다시 승인하거나 거절할 수 없어요."}
        </p>
      )}
      <ErrorBox message={actionErr} />
      {d.run && (
        <p>
          <button className="link" onClick={() => onOpenRun(d.run!.run_id)}>분석 기록 보기</button>
        </p>
      )}
    </section>
  );
}

/** 알림 링크가 막혔을 때: 요청 번호(R-XXXXXX)로 본인 승인 요청을 찾는다. */
export function ApprovalLookup({ user, onFound }: { user: string; onFound: (approvalId: string) => void }) {
  const [ref, setRef] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const find = () => {
    setErr(null);
    api.lookupApproval(user, ref).then((r) => onFound(r.approval_id), (e) => setErr(errorText(e)));
  };
  return (
    <div className="approval-lookup" aria-label="요청 번호로 찾기">
      <label htmlFor="approval-ref-input" className="lookup-label">요청 번호</label>
      <div className="lookup-controls">
      <input id="approval-ref-input" aria-label="요청 번호" placeholder="R-1A2B3C" value={ref} onChange={(e) => setRef(e.target.value)} />
      <button className="secondary" onClick={find} disabled={!ref.trim()}>요청 찾기</button>
      </div>
      <ErrorBox message={err} />
    </div>
  );
}
