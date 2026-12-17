import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { fmtTime } from "../labels";
import type { Me } from "../types";
import { ErrorBox, Loading } from "./Badges";

const KEY_KO: Record<string, string> = {
  user_id: "사용자 ID",
  display_name: "이름",
  workplace: "사업장",
  industry: "업종",
  job_role: "직무",
  equipment: "관리 대상 장비",
  interests: "주요 관리 위험",
  notification_preferences: "알림 설정",
  synthetic: "합성 데이터",
  channel: "채널",
  min_decision: "알림을 받는 조건",
  auto_process: "자동 분석",
  // 기존 위험성평가 body(jsonb)
  hazards: "위험요인",
  controls: "기존 예방 대책",
  gaps_known: "알려진 보완 사항",
  resolution: "처리 결과",
  last_reviewed: "최종 검토일",
};

const VALUE_KO: Record<string, string> = { construction: "건설업", logistics_warehouse: "물류·창고업", manufacturing: "제조업", mock_email: "이메일(실습)", mock_slack: "Slack(실습)", ACTION: "담당자 검토 필요", CURRENT: "사용 중", RESOLVED: "해결 완료" };
const show = (v: unknown): string =>
  Array.isArray(v)
    ? v.join(", ")
    : typeof v === "boolean"
      ? v ? "예" : "아니요"
      : typeof v === "object" && v
        ? Object.entries(v).map(([k, x]) => `${KEY_KO[k] ?? k}: ${show(x)}`).join(" · ")
        : typeof v === "string" ? VALUE_KO[v] ?? v : String(v ?? "—");

export function ProfileView({ user }: { user: string }) {
  const [me, setMe] = useState<Me | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let off = false;
    setMe(null);
    setErr(null);
    api.me(user).then((m) => !off && setMe(m), (e) => !off && setErr(errorText(e)));
    return () => {
      off = true;
    };
  }, [user]);
  if (err) return <ErrorBox message={err} />;
  if (!me) return <Loading />;
  const profile = me.profile;
  const known = new Set(["workplace", "display_name", "industry", "job_role", "role", "equipment", "interests", "notification_preferences"]);
  const name = profile.workplace || profile.display_name;
  const other = Object.entries(profile).filter(([key]) => !known.has(key));
  const items = (v: unknown) => Array.isArray(v) ? v : v == null || v === "" ? [] : [v];
  const facts = (v: unknown) => typeof v === "object" && v && !Array.isArray(v) ? Object.entries(v) : [];
  return (
    <div className="workplace-page">
      <section className="workplace-overview" aria-label="프로필">
        <div className="workplace-identity">
          <span className="workplace-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21V10l6-3v5l6-3v5l6-3v10H3Z M7 17h1 M12 17h1 M17 17h1"/></svg></span>
          <div><p className="workplace-kicker">{show(profile.industry)}{profile.synthetic === true ? " · 교육용 사업장" : ""}</p><h3>{show(name)}</h3><p>{show(profile.job_role ?? profile.role ?? profile.display_name)}</p></div>
        </div>
        <div className="workplace-scope">
          {[["관리 대상 장비", profile.equipment], ["주요 관리 위험", profile.interests]].map(([label, value], i) => <section className="scope-group" key={i}>
            <h4>{String(label)}</h4>
            {items(value).length ? <ul className="scope-items">{items(value).map((v, j) => <li key={j}>{show(v)}</li>)}</ul> : <p className="muted">등록된 정보가 없어요.</p>}
          </section>)}
        </div>
      </section>
      <section className="assessment-section" aria-label="기존 위험성평가">
        <div className="work-section-header"><div><h3>기존 위험성평가 <span className="section-count">{me.assessments.length}건</span></h3><p className="muted small">AI가 새로운 사건과 비교하는 기존 안전관리 기준이에요.</p></div></div>
        {!me.assessments.length && <p className="muted">등록된 위험성평가가 없어요.</p>}
        <ul className="assessments assessment-list">
          {me.assessments.map(a => {
            const body = a.body && typeof a.body === "object" ? a.body : null;
            const remaining = body ? Object.entries(body).filter(([key]) => !["hazards", "controls", "last_reviewed"].includes(key)) : [];
            return <li key={a.assessment_id} className="assessment-record">
              <details className="assessment-disclosure"><summary className="assessment-heading"><div><h4>{a.title}</h4><p className="small muted">{body?.last_reviewed != null ? `최종 검토일 ${show(body.last_reviewed)}` : `마지막 업데이트 ${fmtTime(a.updated_at)}`}</p></div><span className="assessment-status">{VALUE_KO[a.status] ?? a.status}</span></summary>
              {body ? <><div className="assessment-pair">
                {([['hazards','위험요인'],['controls','기존 예방 대책']] as const).filter(([k]) => k in body).map(([k, title]) => <div className={`assessment-fact ${k}`} key={k}><h5><span className="fact-mark" aria-hidden="true"/>{title}</h5>{items(body[k]).length ? <ul>{items(body[k]).map((v,i) => <li key={i}>{show(v)}</li>)}</ul> : <p className="muted">없음</p>}</div>)}
              </div>{remaining.length > 0 && <dl className="assessment-extra">{remaining.map(([k,v]) => <div key={k}><dt>{KEY_KO[k] ?? k}</dt><dd>{Array.isArray(v) && !v.length ? "없음" : show(v)}</dd></div>)}</dl>}</> : <p>{show(a.body)}</p>}
              <details className="quiet-details"><summary>문서 정보</summary><p className="small muted">문서 ID {a.assessment_id} · {a.issue_key} · 마지막 업데이트 {fmtTime(a.updated_at)}</p></details>
            </details></li>;
          })}
        </ul>
      </section>
      <section className="workplace-settings" aria-label="프로필 설정">
        <details className="quiet-details"><summary>알림 및 분석 설정</summary><dl className="settings-facts">{facts(profile.notification_preferences).map(([k,v]) => <div key={k}><dt>{KEY_KO[k] ?? k}</dt><dd>{k === "auto_process" && typeof v === "boolean" ? (v ? "켜짐" : "꺼짐") : show(v)}</dd></div>)}</dl>{!facts(profile.notification_preferences).length && <p>{show(profile.notification_preferences)}</p>}</details>
        <details className="quiet-details"><summary>프로필 상세 정보</summary><dl className="settings-facts"><div><dt>이름</dt><dd>{show(profile.display_name)}</dd></div>{other.map(([k,v]) => <div key={k}><dt>{KEY_KO[k] ?? k}</dt><dd>{show(v)}</dd></div>)}</dl></details>
      </section>
    </div>
  );
}
