import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, errorText } from "./api";
import { ApprovalDetailView } from "./components/ApprovalDetailView";
import { ApprovalsView } from "./components/ApprovalsView";
import { Empty, ErrorBox, Loading } from "./components/Badges";
import { EventInbox } from "./components/EventInbox";
import { ProfileView } from "./components/ProfileView";
import { RunDetailView } from "./components/RunDetailView";
import { ProfileSelect } from "./components/ProfileSelect";
import { RunList } from "./components/RunList";
import type { Profile, Ready, RunSummary, SubmitResult } from "./types";

type View = "dashboard" | "events" | "profile" | "approvals";
const USER_KEY = "safetymate.user";
const DETAIL_PATH = /^\/approvals\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/i;

/** 주소창 /approvals/{요청 ID}(알림 링크)에서 요청 ID를 읽는다. 형식이 틀리면 null(다른 요청으로 바꾸지 않는다). */
export function approvalIdFromPath(pathname: string): string | null {
  const m = DETAIL_PATH.exec(pathname);
  return m ? m[1].toLowerCase() : null;
}

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(() => localStorage.getItem("safetymate.theme") === "dark" ? "dark" : "light");
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem("safetymate.theme", theme); }, [theme]);
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [bootErr, setBootErr] = useState<string | null>(null);
  const [user, setUser] = useState<string | null>(() => localStorage.getItem(USER_KEY));
  const [detailId, setDetailId] = useState<string | null>(() => approvalIdFromPath(window.location.pathname));
  const [view, setView] = useState<View>(() => (approvalIdFromPath(window.location.pathname) ? "approvals" : "dashboard"));
  const openDetail = useCallback((id: string | null) => {
    setDetailId(id);
    window.history.pushState(null, "", id ? `/approvals/${id}` : "/");
  }, []);
  useEffect(() => {
    const onPop = () => { const id = approvalIdFromPath(window.location.pathname); setDetailId(id); if (id) setView("approvals"); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const [runs, setRuns] = useState<RunSummary[] | null>(null);
  const [runsErr, setRunsErr] = useState<string | null>(null);
  // 선택한 실행은 '그 실행을 고른 사용자'와 함께 저장한다. 프로필을 바꾼 첫 렌더에서
  // 이전 사용자의 실행을 새 사용자로 조회(→ 404)하지 않도록 선택을 사용자에 묶는다.
  const [selection, setSelection] = useState<{ user: string; runId: string } | null>(null);
  const selected = selection && selection.user === user ? selection.runId : null;
  const setSelected = useCallback((runId: string | null) => {
    setSelection(runId && user ? { user, runId } : null);
  }, [user]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    Promise.all([api.profiles(), api.ready()]).then(
      ([p, r]) => {
        setProfiles(p);
        setReady(r);
      },
      (e) => setBootErr(errorText(e)),
    );
  }, []);

  // 저장된 사용자가 더 이상 없으면 선택 해제
  useEffect(() => {
    if (profiles && user && !profiles.some((p) => p.user_id === user)) setUser(null);
  }, [profiles, user]);

  // 프로필을 바꾼 뒤 늦게 도착한 이전 사용자의 응답은 버린다.
  const userRef = useRef(user);
  userRef.current = user;
  const loadRuns = useCallback(() => {
    if (!user) return;
    api.runs(user).then(
      (r) => {
        if (userRef.current !== user) return;
        setRuns(r);
        setRunsErr(null);
      },
      (e) => userRef.current === user && setRunsErr(errorText(e)),
    );
  }, [user]);

  useEffect(() => {
    setRuns(null);
    setRunsErr(null);
    if (user) localStorage.setItem(USER_KEY, user);
    else localStorage.removeItem(USER_KEY);
    loadRuns();
  }, [user, loadRuns]);

  // 진행 중인 실행이 있으면 목록 상태를 주기적으로 갱신(상세 화면은 SSE로 갱신)
  const busy = useMemo(() => runs?.some((r) => r.status === "QUEUED" || r.status === "RUNNING") ?? false, [runs]);
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(loadRuns, 3000);
    return () => clearInterval(t);
  }, [busy, loadRuns]);

  const changed = useCallback(() => {
    loadRuns();
    setTick((t) => t + 1);
  }, [loadRuns]);

  const submitted = (r: SubmitResult) => {
    if (userRef.current !== user) return;
    setSelected(r.run_id);
    setView("dashboard");
    changed();
  };

  const counts = useMemo(() => {
    const c = { total: 0, action: 0, silent: 0, hold: 0, waiting: 0, failed: 0 };
    for (const r of runs ?? []) {
      c.total++;
      if (r.decision === "ACTION") c.action++;
      if (r.decision === "SILENT") c.silent++;
      if (r.decision === "HOLD") c.hold++;
      if (r.status === "WAITING_APPROVAL") c.waiting++;
      if (r.status === "FAILED") c.failed++;
    }
    return c;
  }, [runs]);

  const current = profiles?.find((p) => p.user_id === user);
  const waitingRuns = (runs ?? []).filter(r => r.status === "WAITING_APPROVAL");
  const otherRuns = (runs ?? []).filter(r => r.status !== "WAITING_APPROVAL");

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" width="26" height="26"><path d="M16 3.5 27 8v8c0 6-5 10-11 13-6-3-11-7-11-13V8L16 3.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="m11 16 3.5 3.5 7-8" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
          <div>
            <h1>SafetyMate</h1>
            <p className="muted small">AI 안전관리 비서 · 실습용</p>
          </div>
        </div>
        <nav className="nav" aria-label="화면">
          {(
            [
              ["dashboard", "내 업무"],
              ["events", "사고·안전 공지"],
              ["approvals", `검토 요청${counts.waiting ? ` (${counts.waiting})` : ""}`],
              ["profile", "내 사업장"],
            ] as const
          ).map(([k, t]) => (
            <button key={k} className={view === k ? "nav-btn active" : "nav-btn"}
                    onClick={() => { if (detailId) openDetail(null); if (k === "dashboard") setSelected(null); setView(k); if (k === "dashboard" || k === "approvals") changed(); }} disabled={!user}
                    aria-current={view === k ? "page" : undefined}>
              {t}
            </button>
          ))}
        </nav>
        <div className="header-controls">
          <ProfileSelect profiles={profiles ?? []} value={user ?? ""} onChange={v => { if (v !== (user ?? "")) { userRef.current = v || null; setRuns(null); setRunsErr(null); setSelection(null); setUser(v || null); } }} />
          <button type="button" className="theme-toggle secondary" aria-label={theme === "light" ? "다크 모드로 전환" : "라이트 모드로 전환"} onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
            {theme === "light" ? "☾" : "☀"}
          </button>
        </div>
      </header>

      {ready && (
        <details className={`readybar ${ready.status === "ready" ? "ok" : "bad"}`} data-testid="readybar">
          <summary><span className="ready-dot" aria-hidden="true" />{ready.status === "ready" ? "분석 준비 완료" : "분석 준비 필요"} · {ready.agent_mode === "fixture" ? "오프라인 실습" : "Live LLM"}<span className="ready-more">시스템 상태</span></summary>
          <div className="ready-details">
          {ready.agent_mode === "fixture" && (
            <strong className="fixture-flag">오프라인 데모 모드: 스크립트 모델·키워드 검색(실제 LLM 판단 아님) · </strong>
          )}
          DB {ready.status === "ready" ? "준비됨" : "준비 안 됨"} · 청크 {String(ready.database?.chunks ?? "?")}개 · LLM{" "}
          {ready.agent_mode === "fixture" ? "사용 안 함" : ready.llm_configured ? `설정됨(${ready.chat_model})` : "미설정"} · LangSmith{" "}
          {ready.langsmith_tracing ? `추적 중(${ready.langsmith_project})` : "꺼짐"}
          </div>
        </details>
      )}
      <ErrorBox message={bootErr} />

      <main className={`page-${view}${selected && view === "dashboard" ? " page-run-detail" : ""}`}>
        {!profiles && !bootErr && <Loading what="사업장 정보 불러오는 중" />}
        {profiles && !user && (
          <Empty>
            <h2>사업장을 선택해 주세요</h2>
            <p>오른쪽 위에서 사업장을 선택해 주세요. 해당 담당자의 검토 요청과 처리 기록을 확인할 수 있어요.</p>
            <p className="muted small">교육용 로컬 앱이에요. 프로필 선택은 인증이 아니에요.</p>
            {detailId && <p className="small">알림 링크로 들어왔습니다. 본인 프로필을 고르면 그 계정의 요청인지 확인한 뒤 열립니다.</p>}
          </Empty>
        )}

        {user && view === "approvals" && detailId && (
          <ApprovalDetailView
            key={`${user}:${detailId}`}
            user={user}
            approvalId={detailId}
            onClose={() => openDetail(null)}
            onOpenRun={(id) => {
              openDetail(null);
              setSelected(id);
              setView("dashboard");
            }}
          />
        )}

        {user && view === "profile" && <><div className="page-heading"><h2>내 사업장</h2><p className="muted">AI가 판단에 사용하는 프로필과 기존 위험성평가를 확인해요.</p></div><ProfileView key={user} user={user} /></>}
        {user && view === "approvals" && !detailId && (
          <><div className="page-heading"><h2>검토 요청</h2><p className="muted">검토할 요청과 완료한 기록을 확인해요.</p></div><ApprovalsView
            key={user}
            user={user}
            refreshKey={tick}
            onOpenDetail={(id) => openDetail(id)}
            onOpenRun={(id) => {
              setSelected(id);
              setView("dashboard");
            }}
          /></>
        )}
        {user && view === "events" && (
          <><div className="page-heading"><h2>사고·안전 공지</h2><p className="muted">사건을 선택하면 AI가 현재 사업장과의 관련성을 분석해요.</p></div>
          <section className="card catalog"><EventInbox key={user} user={user} onSubmitted={submitted} /></section></>
        )}
        {user && view === "dashboard" && (
          selected ? <><div className="detail-toolbar"><button className="secondary" onClick={() => setSelected(null)}>← 내 업무로</button><span className="muted small">{current?.display_name}</span></div><section className="detail"><RunDetailView key={`${user}:${selected}`} user={user} runId={selected} onChanged={changed} /></section></> :
          <>
            <div className="page-heading home-heading">
              <div><p className="eyebrow">{current?.display_name} · 업무 현황</p><h2>{runs === null ? "업무를 불러오고 있어요" : counts.waiting ? `검토할 요청이 ${counts.waiting}건 있어요` : "지금 검토할 업무가 없어요"}</h2><p className="muted">{counts.waiting ? "사고 내용과 기존 기준을 확인한 뒤 검토 결과를 남겨 주세요." : "새 사건과 기존 안전관리 기준을 비교할 수 있어요."}</p></div>
              <button className={counts.waiting ? "secondary" : "primary-task"} onClick={() => setView("events")}>새 사건 분석하기</button>
            </div>
            <ErrorBox message={runsErr} />
            {!runs && !runsErr && <Loading />}
            {runs && <><section className="work-section priority-work"><div className="section-heading"><h3>검토 대기 <span className="count">{waitingRuns.length}</span></h3><button className="link" onClick={() => setView("approvals")}>검토 요청 전체 보기 →</button></div>
              {waitingRuns.length ? <RunList runs={waitingRuns} selected={null} onSelect={setSelected} /> : <div className="task-empty"><span className="task-empty-icon" aria-hidden="true">✓</span><div><strong>새로 도착한 요청이 없어요.</strong><p className="muted">새 요청이 오면 여기에 표시돼요.</p></div><button className="secondary" onClick={() => setView("events")}>사건 목록 보기</button></div>}</section>
              <section className="work-section"><div className="section-heading"><h3>최근 분석 기록 <span className="count">{otherRuns.length}</span></h3><button className="link" onClick={loadRuns}>새로고침</button></div><RunList runs={otherRuns} selected={null} onSelect={setSelected} /></section></>}
            <details className="home-stats quiet-details"><summary>분석 현황</summary><section className="stats" aria-label="요약">
              {[[counts.total,"분석한 사건"],[counts.waiting,"검토 대기"],[counts.action,"담당자 검토 필요"],[counts.silent,"추가 알림 불필요"],[counts.hold,"추가 확인 필요"],[counts.failed,"분석 실패"]].map(([n,t]) => <div className="stat" key={String(t)}><b>{runs ? n : "—"}</b>{t}</div>)}
            </section></details>
          </>
        )}
      </main>
      <footer className="footer muted small">
        교육용 합성 이벤트와 프로필을 사용해요. AI 보고서는 담당자의 최종 검토와 법적 판단을 대체하지 않아요. 발송은 실습용 기록으로만 남아요.
      </footer>
    </div>
  );
}
