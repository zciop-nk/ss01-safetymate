import { useEffect, useId, useRef, useState } from "react";
import { api, downloadUrl } from "../api";
import type { EvidenceRow } from "../types";
import { Markdown, safeUrl } from "./Markdown";
import { AssessmentComparison } from "./ReviewComparison";

export function directPdfPage(url: string | null, page: number): string | null {
  if (!url || !Number.isInteger(page) || page < 1) return null;
  try { const u = new URL(url); if (u.protocol !== "https:" || u.username || u.password || !/\.pdf$/i.test(u.pathname)) return null; u.hash = `page=${page}`; return u.href; } catch { return null; }
}

const CHECK: Record<string, string> = { PASS: "인용 출처 검사 통과", NEEDS_REVIEW: "확인이 필요한 인용이 있어요", FAIL: "인용 검증 실패" };
const MOBILE = "(max-width: 900px)";
export function ReviewDocument({ user, runId, markdown, validation, refreshKey = 0 }: {
  user: string; runId: string | undefined; markdown: string;
  validation?: { status: string; problems?: string[] } | null; refreshKey?: number;
}) {
  const id = useId();
  const [result, setResult] = useState<{ key: string; rows: EvidenceRow[]; error: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const [selection, setSelection] = useState<{ chunk: string; occurrence?: number } | null>(null);
  const [mobile, setMobile] = useState(() => typeof window.matchMedia === "function" && window.matchMedia(MOBILE).matches);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState<string | null>(null);
  const [headings, setHeadings] = useState<string[]>([]);
  const source = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const origin = useRef<{ element: HTMLElement; occurrence?: string } | null>(null);
  const paper = useRef<HTMLElement>(null);
  const [returnFocus, setReturnFocus] = useState(0);
  const scope = `${user}:${runId ?? ""}:${refreshKey}:${retry}`;
  const current = result?.key === scope ? result : null;
  const rows = current?.rows ?? [];
  const cited = [...new Set([...markdown.matchAll(/\[\[([A-Za-z0-9][A-Za-z0-9_.:-]{0,127})\]\]/g)].map(m => m[1]))];
  const ordered = [...new Map(rows.map(r => [r.chunk_id, r])).values()].sort((a,b) => Number(b.cited) - Number(a.cited) || a.rank - b.rank);
  const citedIds = [...new Set([...cited, ...ordered.filter(r => r.cited).map(r => r.chunk_id)])];
  const otherIds = ordered.filter(r => !citedIds.includes(r.chunk_id)).map(r => r.chunk_id);
  const ids = [...citedIds, ...otherIds];
  const selected = selection && ids.includes(selection.chunk) ? selection.chunk : undefined;
  const row = rows.find(r => r.chunk_id === selected);
  const pdf = row ? directPdfPage(row.source_url, row.page) : null;
  useEffect(() => { setHeadings(Array.from(paper.current?.querySelectorAll(".markdown h1,.markdown h2,.markdown h3") ?? []).map(el=>el.textContent??"")); }, [markdown]);
  useEffect(() => { setPdfOpen(null); if(source.current) source.current.scrollTop=0; if(dialog.current) dialog.current.scrollTop=0; }, [selected]);
  useEffect(() => {
    let off = false;
    if (!runId) { setResult({ key: scope, rows: [], error: false }); return; }
    api.evidence(user, runId).then(r => {
      if (!off) setResult({ key: scope, rows: Array.isArray(r) ? r : [], error: !Array.isArray(r) });
    }, () => { if (!off) setResult({ key: scope, rows: [], error: true }); });
    return () => { off = true; };
  }, [scope, user, runId]);
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(MOBILE);
    const change = () => { setMobile(mq.matches); setSheetOpen(false); };
    mq.addEventListener?.("change", change);
    return () => mq.removeEventListener?.("change", change);
  }, []);
  useEffect(() => {
    const d = dialog.current;
    if (mobile && sheetOpen && d && !d.open) { d.showModal(); }
    if (!mobile || !sheetOpen) return;
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [mobile, sheetOpen]);
  const showSources = (from?: HTMLElement) => {
    if (from) origin.current = {element:from, occurrence:from.dataset.occurrence};
    if (mobile) setSheetOpen(true);
    else { source.current?.focus({ preventScroll: true }); const r=source.current?.getBoundingClientRect(); if(r && (r.top<0 || r.top>window.innerHeight-100)) source.current?.scrollIntoView?.({block:"nearest",behavior:"auto"}); }
  };
  const choose = (chunk: string, from?: HTMLElement) => {
    setSelection({ chunk, occurrence: from?.dataset.occurrence === undefined ? undefined : Number(from.dataset.occurrence) });
    if (from) showSources(from);
  };
  const back = () => {
    setPdfOpen(null);
    setSelection(null);
    if (dialog.current?.open) dialog.current.close();
    setSheetOpen(false);
    setReturnFocus(n => n+1);
  };
  useEffect(() => {
    if (!returnFocus || !origin.current) return;
    const saved = origin.current;
    const target = saved.occurrence !== undefined ? Array.from(paper.current?.querySelectorAll<HTMLButtonElement>(".inline-citation") ?? []).find(el => el.dataset.occurrence === saved.occurrence) : saved.element;
    origin.current = null;
    if (target?.isConnected) { target.focus({preventScroll:true}); target.scrollIntoView?.({block:"nearest",behavior:"auto"}); }
  }, [returnFocus]);
  const jumpToHeading = (i: number) => { const el=paper.current?.querySelectorAll<HTMLElement>(".markdown h1,.markdown h2,.markdown h3")[i]; if(el){el.tabIndex=-1;el.focus({preventScroll:true});el.scrollIntoView?.({block:"start",behavior:"auto"});} };
  const list = (group: string[]) => <ul className="source-list">{group.map(v => {
    const data = rows.find(r => r.chunk_id === v);
    return <li key={v}><button type="button" className={v === selected ? "selected" : ""} aria-pressed={v === selected} onClick={() => choose(v)}>
      <span className="source-number">{cited.includes(v) ? `[${cited.indexOf(v)+1}]` : ""}</span><span><strong>{data?.title ?? "저장 근거 미확인"}</strong><small>{data ? `${data.page}쪽` : v}</small></span><span aria-hidden="true">›</span>
    </button></li>;
  })}</ul>;
  const content = <>
    <header className="source-header"><div><h4 id={`${id}-title`}>판단 근거</h4><p className="small muted">인용 {citedIds.length}개 · 그 외 검색 {otherIds.length}개</p></div>
      {(mobile || (selection && origin.current)) && <button type="button" className="secondary source-return" onClick={back}>{origin.current?.occurrence !== undefined ? "읽던 문장으로" : "닫기"}</button>}</header>
    <div aria-live="polite" className="source-content">
      {!current ? <p className="muted">근거를 불러오고 있어요.</p> : current.error ? <div><p>근거를 불러오지 못했어요.</p><button type="button" className="secondary" onClick={() => setRetry(n => n + 1)}>다시 시도</button></div> : selected ? <>
        <div className="source-navigation"><button type="button" className="link" onClick={() => setSelection(null)}>← 자료 목록</button><div className="row"><button type="button" className="secondary source-step" aria-label="이전 근거" disabled={ids.indexOf(selected) <= 0} onClick={() => choose(ids[ids.indexOf(selected)-1])}>‹</button><span className="small muted">{ids.indexOf(selected)+1}/{ids.length}</span><button type="button" className="secondary source-step" aria-label="다음 근거" disabled={ids.indexOf(selected) >= ids.length-1} onClick={() => choose(ids[ids.indexOf(selected)+1])}>›</button></div></div>
        {row ? <><p className="source-eyebrow">{row.cited ? "판단에 사용한 근거" : "검색된 참고 자료"}</p><h5>{row.title}</h5><p className="small muted">{row.publisher ? `${row.publisher} · ` : ""}{row.page}쪽</p>
          <blockquote className="source-excerpt">{row.text}</blockquote><p className="small muted">저장된 발췌문이에요. PDF 전체나 문장 위치를 나타내지는 않아요.</p>
          {row.source_url && safeUrl(row.source_url) && <a href={pdf ?? safeUrl(row.source_url)} target="_blank" rel="noopener noreferrer">공식 자료 원문 열기{pdf ? ` (${row.page}쪽)` : ""} ↗</a>}
          {pdf && <div className="pdf-preview-tools"><button type="button" className="secondary" aria-expanded={pdfOpen===pdf} onClick={()=>setPdfOpen(pdfOpen===pdf?null:pdf)}>{pdfOpen===pdf?"PDF 미리보기 닫기":"PDF 페이지 미리보기"}</button>{pdfOpen===pdf&&<><p className="small muted">외부 PDF를 브라우저 뷰어로 열어요. 제공처의 정책이나 브라우저에 따라 표시되지 않을 수 있어요. 문장 위치는 검증되지 않았어요.</p><iframe title={`공식 PDF ${row.page}쪽 미리보기`} src={pdf} referrerPolicy="no-referrer" sandbox="allow-scripts" className="source-pdf"/><p className="small muted">보이지 않으면 위 원문 열기를 사용해 주세요.</p></>}</div>}
          <details className="quiet-details"><summary>검색 상세 정보</summary><p className="small muted">{row.chunk_id} · 유사도 {row.score.toFixed(3)} · 검색 순서 {row.rank}</p><p className="small muted">검색어: {row.query}</p></details></> : <p>이 인용과 일치하는 저장 근거를 찾지 못했어요. 원문과 인용을 직접 확인해 주세요. ({selected})</p>}
      </> : <><p className="source-instruction">보고서 속 인용 번호를 누르거나 아래 자료를 선택해 주세요.</p>
        {citedIds.length > 0 ? <><h5>인용 근거</h5>{list(citedIds)}</> : <p className="muted">연결된 인용 근거가 없어요.</p>}
        {otherIds.length > 0 && <details className="quiet-details"><summary>그 외 검색 자료 {otherIds.length}개</summary>{list(otherIds)}</details>}
      </>}
    </div>
  </>;
  return <section className="review-document" aria-label="보고서와 근거">
    <div className="review-document-toolbar"><div><h3>검토 보고서</h3><p className="muted small">인용 번호를 선택해 판단 근거를 확인해 주세요.</p></div><div className="row wrap"><button type="button" className="secondary mobile-source-button" onClick={e => showSources(e.currentTarget)}>근거 목록</button>{runId && <a className="button secondary" href={downloadUrl(user, runId)} download>보고서 다운로드 (.md)</a>}</div></div>
    {validation && <div className="review-validation"><span className={`badge validation-${validation.status.toLowerCase()}`}>{CHECK[validation.status] ?? "인용 상태 확인 필요"}</span>{validation.problems?.length ? <details className="quiet-details"><summary>확인할 항목 {validation.problems.length}개</summary><ul>{validation.problems.map((v,i) => <li key={i}>{v}</li>)}</ul></details> : null}</div>}
    {markdown.includes("TODO") && <p className="report-notice small">보고서에 미완성 항목이 있어요. 해당 내용을 확인한 뒤 결정해 주세요.</p>}
    <AssessmentComparison key={`${user}:${runId}`} user={user} markdown={markdown}/>
    <div className="review-desk-grid">
      <article className="review-paper" ref={paper}>
        <div className="paper-header"><p className="paper-caption">보고서 원문 <span>AI 작성 초안</span></p>
          {headings.length>1 && <nav className="review-reading-nav" aria-label="핵심 검토 위치">
            {headings.map((h,i)=>/기존.*차이|개선.*대책|추가 확인/.test(h) ? <button key={i} type="button" className="secondary" onClick={()=>jumpToHeading(i)}>{h} <span aria-hidden="true">↓</span></button> : null)}
            <details className="quiet-details document-outline"><summary>전체 목차 <span className="outline-count">{headings.length}</span></summary><ol>{headings.map((h,i)=><li key={i}><button type="button" className="link" onClick={()=>{jumpToHeading(i);}}>{h}</button></li>)}</ol></details>
          </nav>}
        </div><Markdown text={markdown} citationIds={cited} activeOccurrence={selection?.occurrence} onCitation={choose}/></article>
      {!mobile && <aside className="review-source" ref={source} tabIndex={-1} aria-labelledby={`${id}-title`}>{content}</aside>}
    </div>
    {mobile && sheetOpen && <dialog className="source-sheet" ref={dialog} aria-labelledby={`${id}-title`} onCancel={e => {e.preventDefault();back();}}>{content}</dialog>}
  </section>;
}
