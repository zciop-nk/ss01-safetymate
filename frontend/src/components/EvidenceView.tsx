import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import type { EvidenceRow } from "../types";
import { Empty, ErrorBox, Loading } from "./Badges";
import { safeUrl } from "./Markdown";

/** 검색된 근거(문서 발췌). 판단에 사용된 근거는 '인용' 배지로 구분한다. 발췌는 비신뢰 텍스트 → 일반 텍스트로만 렌더링. */
export function EvidenceView({ user, runId, refreshKey }: { user: string; runId: string; refreshKey: number }) {
  const [rows, setRows] = useState<EvidenceRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [onlyCited, setOnlyCited] = useState(false);

  useEffect(() => {
    let off = false;
    api.evidence(user, runId).then((r) => !off && setRows(r), (e) => !off && setErr(errorText(e)));
    return () => {
      off = true;
    };
  }, [user, runId, refreshKey]);

  if (err) return <ErrorBox message={err} />;
  if (!rows) return <Loading />;
  if (!rows.length) return <Empty>이번 분석에 저장된 검색 근거가 없어요. 기존 규칙으로 판단했거나 검색 기준을 충족한 문서가 없을 수 있어요.</Empty>;
  const shown = onlyCited ? rows.filter((r) => r.cited) : rows;
  return (
    <div>
      <h3>참고 자료 {rows.length}개 <span className="section-count">판단에 사용 {rows.filter(r => r.cited).length}개</span></h3>
      <p className="muted small">AI가 실제로 찾은 자료예요. 인용된 근거는 판단에 사용한 자료를 뜻해요.</p>
      <label className="small">
        <input type="checkbox" checked={onlyCited} onChange={(e) => setOnlyCited(e.target.checked)} /> 인용된 근거만 보기 (
        {rows.filter((r) => r.cited).length}/{rows.length})
      </label>
      <div className="cards">
        {[...shown].sort((a,b) => Number(b.cited) - Number(a.cited) || a.rank - b.rank).map((r) => (
          <article key={r.chunk_id} className={`card evidence ${r.cited ? "cited" : ""}`} id={`ev-${r.chunk_id}`}>
            <header className="evidence-heading"><div><h4>{r.title}</h4><p className="muted small">{r.publisher ? `${r.publisher} · ` : ""}{r.document_id} · {r.page}쪽{r.category ? ` · ${r.category}` : ""}</p></div>{r.cited ? <span className="badge cited">인용</span> : <span className="small muted">참고</span>}</header>
            <blockquote className="excerpt">{r.text.length > 600 ? r.text.slice(0, 600) + "…" : r.text}</blockquote>
            {r.text.length > 600 && <details className="quiet-details"><summary>발췌문 전체 보기</summary><p className="excerpt">{r.text}</p></details>}
            <p className="small muted evidence-metrics"><code>{r.chunk_id}</code> · 유사도 {r.score.toFixed(3)} · 검색 순서 {r.rank}</p>
            <p className="muted small">
              검색어: {r.query}
              {r.source_url && safeUrl(r.source_url) && (
                <>
                  {" · "}
                  <a href={safeUrl(r.source_url)} target="_blank" rel="noopener noreferrer">
                    원문 보기
                  </a>
                </>
              )}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
