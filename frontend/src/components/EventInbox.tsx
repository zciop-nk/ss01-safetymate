import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import { REASON_LABEL, label } from "../labels";
import type { CatalogItem, SubmitResult } from "../types";
import { Empty, ErrorBox, Loading } from "./Badges";
import { SelectField } from "./SelectField";

const INDUSTRIES: Record<string, string> = { construction: "건설업", food_manufacturing: "식품 제조업", logistics_warehouse: "물류·창고업", manufacturing: "제조업", unknown: "업종 미확인" };
const TYPES: Record<string, string> = { incident_case: "사고 사례", accident: "사고 사례", follow_up_notice: "후속 공지", correction_notice: "정정 공지", correction: "정정 공지" };
const STATES: Record<string, string> = { OPEN: "미해결", RESOLVED: "해결" };
const display = (map: Record<string, string>, value: string | null, fallback: string) => value ? map[value] ?? fallback : fallback;

/** 이벤트 수신함: 예제(합성) 이벤트를 선택한 사용자에게 도착한 것으로 재생한다. */
export function EventInbox({ user, onSubmitted }: { user: string; onSubmitted: (r: SubmitResult) => void }) {
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [industryFilter, setIndustryFilter] = useState("");
  const [last, setLast] = useState<{ file: string; r: SubmitResult } | null>(null);

  useEffect(() => {
    api.catalog().then(setItems, (e) => setErr(errorText(e)));
  }, []);

  const replay = async (file: string) => {
    setBusy(file);
    setErr(null);
    try {
      const r = await api.replay(user, file);
      setLast({ file, r });
      onSubmitted(r);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(null);
    }
  };

  if (!items) return err ? <ErrorBox message={err} /> : <Loading />;
  if (!items.length) return <Empty>확인할 수 있는 예제 사건이 없어요.</Empty>;
  const filtered = items.filter(it => (!industryFilter || it.industry === industryFilter) && `${it.title} ${it.event_id} ${display(INDUSTRIES, it.industry, "")} ${display(TYPES, it.event_type, "")} ${display(STATES, it.status, "")}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return (
    <section aria-label="이벤트 수신함">
      <div className="catalog-head">
        <div className="catalog-filter">
          <label htmlFor="catalog-query">사건 검색</label>
          <div className="catalog-search-wrap">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5"/><path d="m10.5 10.5 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            <input id="catalog-query" value={query} onChange={e => setQuery(e.target.value)} placeholder="사건명 또는 사건 번호" />
          </div>
        </div>
        <SelectField className="catalog-industry-filter" label="업종" value={industryFilter} onChange={setIndustryFilter} options={[{value: "", label: "전체 업종"}, ...Array.from(new Set(items.map(it => it.industry).filter((v): v is string => !!v))).map(v => ({value:v,label:display(INDUSTRIES,v,v)}))]} />
        <p className="catalog-meta" aria-live="polite">{filtered.length}건{query.trim() || industryFilter ? ` / 전체 ${items.length}건` : ""}</p>
      </div>
      <p className="catalog-note">교육용 합성 사건이에요. Live 모드에서 분석하면 모델 비용이 발생할 수 있어요.</p>
      {!filtered.length ? <Empty>검색 조건에 맞는 사건이 없어요. <button className="link" onClick={() => { setQuery(""); setIndustryFilter(""); }}>필터 초기화</button></Empty> : (
        <table className="catalog-table" aria-label="예제 사건 목록">
          <colgroup><col/><col className="col-industry"/><col className="col-type"/><col className="col-status"/><col className="col-action"/></colgroup>
          <thead><tr><th scope="col">사건명</th><th scope="col" className="catalog-industry">업종</th><th scope="col" className="catalog-type">유형</th><th scope="col" className="catalog-status">사건 상태</th><th scope="col">작업</th></tr></thead>
          <tbody>{filtered.map(it => {
            const industry = display(INDUSTRIES, it.industry, "기타·미확인 업종");
            const type = display(TYPES, it.event_type, "기타 유형");
            const state = display(STATES, it.status, "상태 미확인");
            return <tr key={it.file}>
              <td><span className="catalog-title">{it.title}</span><span className="catalog-id">{it.event_id} · v{it.version}</span><span className="catalog-mobile-meta">{industry} · {type} · {state}</span></td>
              <td className="catalog-industry" title={it.industry ?? undefined}>{industry}</td>
              <td className="catalog-type" title={it.event_type}>{type}</td>
              <td className="catalog-status" title={it.status ?? undefined}><span className={`catalog-state ${it.status === "RESOLVED" ? "is-resolved" : ""}`}>{state}</span></td>
              <td><button type="button" className="catalog-action" disabled={busy !== null} onClick={() => replay(it.file)} aria-label={`${it.file} 분석하기`} data-file={it.file}>
                {busy === it.file ? "분석 요청 중…" : "분석하기"}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m6 4 4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button></td>
            </tr>;
          })}</tbody>
        </table>
      )}
      {last && (
        <p className="notice small" role="status">
          {last.file}:{" "}
          {last.r.path === "existing"
            ? (last.r.message ?? "이미 분석한 사건이에요. 기존 결과를 보여 드릴게요.")
            : last.r.path === "deterministic"
              ? `기존 규칙으로 판단 — ${label(REASON_LABEL, last.r.reason_code)} (모델 호출 없음)`
              : "사업장과 관련된 위험인지 분석하고 있어요."}
        </p>
      )}
      <ErrorBox message={err} />
    </section>
  );
}
