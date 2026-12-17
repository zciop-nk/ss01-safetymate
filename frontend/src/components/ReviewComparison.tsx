import { useRef, useState } from "react";
import { api, errorText } from "../api";
import type { Assessment, RunDetail } from "../types";
import { ErrorBox } from "./Badges";
import { Markdown } from "./Markdown";

// Extract complete, explicitly labelled report sections. Never generate or infer recommendations.
export function comparisonSections(markdown: string) {
  const sections: {title:string; text:string}[] = [];
  let current: {title:string; text:string} | undefined;
  let fence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const heading = !fence && line.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      current = {title:heading[1].trim(),text:""};
      sections.push(current);
    } else if (current) current.text += line + "\n";
  }
  return sections.filter(s=>/기존\s*(문서|위험성평가).*차이|개선\s*대책|보완\s*(대책|사항)|예방\s*대책/.test(s.title) && s.text.trim()).map(s=>({...s,text:s.text.trim()}));
}
const readable = (v:unknown):string => typeof v === "string" ? v : Array.isArray(v) ? v.map(readable).join(" · ") : v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
export const comparisonFields = [ ["title","사건명"],["summary","사건 요약"],["details","상세 내용"],["hazard_types","위험 유형"],["equipment","관련 장비"],["work_type","작업 유형"],["industry","업종"],["status","사건 상태"],["reporter_note","추가 안내"] ] as const;
export function changedFields(before:Record<string,unknown>,after:Record<string,unknown>) {
  return comparisonFields.map(([key,label])=>({key,label,before:readable(before[key]),after:readable(after[key])})).filter(v=>v.before!==v.after);
}
export function AssessmentComparison({user,markdown}:{user:string;markdown:string}) {
  const [state,setState]=useState<{rows:Assessment[]}|{error:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const loading=useRef(false);
  const [selected,setSelected]=useState("");
  const sections=comparisonSections(markdown);
  const load=async()=>{if(loading.current)return;loading.current=true;setBusy(true);setState(null);try {const m=await api.me(user);if(!Array.isArray(m.assessments))throw Error("invalid response");setState({rows:m.assessments});setSelected("");}catch(e){setState({error:errorText(e)});}finally{loading.current=false;setBusy(false);}};
  const rows=state&&"rows" in state?state.rows:[];
  const record=rows.find(a=>a.assessment_id===selected);
  const body=record?.body && typeof record.body === "object" ? record.body : null;
  return <details className="comparison disclosure-workbench" onToggle={e=>{if(e.currentTarget.open&&!state&&!busy)void load();}}>
    <summary><span className="comparison-summary-copy"><span>기존 위험성평가와 비교</span><small>현재 등록 문서와 직접 대조</small></span></summary>
    <p className="muted small">현재 등록된 문서와 저장된 AI 보고서를 나란히 읽어요. 분석 당시의 문서 버전이나 자동 일치 판정은 아니에요.</p>
    {busy&&<p role="status">위험성평가 문서를 불러오고 있어요.</p>}
    {state&&"error" in state&&<><ErrorBox message={state.error}/><button className="secondary" onClick={load}>다시 시도</button></>}
    {state&&"rows" in state&&(!rows.length?<p>등록된 위험성평가 문서가 없어요.</p>:<div className="comparison-grid">
      <section><h4>현재 등록 문서</h4><div className="comparison-picks" role="group" aria-label="비교할 위험성평가 문서">{rows.map(a=><button key={a.assessment_id} type="button" className="secondary" aria-pressed={selected===a.assessment_id} onClick={()=>setSelected(a.assessment_id)}>{a.title}</button>)}</div>
      {record?<div className="comparison-document"><h5>{record.title}</h5><p className="muted small">업데이트 {record.updated_at.slice(0,10)}</p>{body?<dl>{Object.entries(body).map(([key,value])=><div key={key}><dt>{({hazards:"위험요인",controls:"기존 예방 대책",gaps_known:"알려진 보완 사항",last_reviewed:"최종 검토일",resolution:"처리 결과"} as Record<string,string>)[key]??key}</dt><dd>{readable(value)||"기록 없음"}</dd></div>)}</dl>:<p>{readable(record.body)||"저장된 본문이 없어요."}</p>}</div>:<p className="muted">비교할 문서를 선택해 주세요.</p>}</section>
      <section><h4>AI 보고서의 비교·개선 내용</h4><p className="muted small">저장된 보고서의 해당 제목 아래 내용을 그대로 표시해요.</p>{sections.length?sections.map((s,i)=><div className="comparison-document" key={i}><h5>{s.title}</h5><Markdown text={s.text}/></div>):<p>비교·개선 제목이 있는 구간을 찾지 못했어요. 아래 보고서 원문을 확인해 주세요.</p>}</section>
    </div>)}
  </details>;
}
export function EventVersionComparison({user,eventId,version,runId}:{user:string;eventId:string;version:number;runId:string}) {
  const [state,setState]=useState<{before:RunDetail;after:RunDetail}|{message:string}|{error:string}|null>(null);
  const [busy,setBusy]=useState(false);
  const loading=useRef(false);
  const load=async()=>{if(loading.current)return;loading.current=true;setBusy(true);setState(null);try {
    const runs=await api.runs(user);
    const same=runs.filter(r=>r.event_id===eventId&&r.run_id!==runId&&r.event_version!==version);
    const older=same.filter(r=>r.event_version<version).sort((a,b)=>b.event_version-a.event_version)[0];
    const newer=same.filter(r=>r.event_version>version).sort((a,b)=>a.event_version-b.event_version)[0];
    const other=older??newer;
    if(!other){setState({message:"이 사업장에 저장된 다른 버전의 분석 기록이 없어요. 비교할 원문이 확보되면 확인할 수 있어요."});return;}
    const [current,previous]=await Promise.all([api.run(user,runId),api.run(user,other.run_id)]);
    if(current.event_id!==eventId||previous.event_id!==eventId||current.event_version!==version||previous.event_version!==other.event_version||!current.event||!previous.event){setState({message:"같은 사건의 두 원문을 확인하지 못했어요. 변경 내용을 추정하지 않아요."});return;}
    setState(current.event_version>previous.event_version?{before:previous,after:current}:{before:current,after:previous});
  }catch(e){setState({error:errorText(e)});}finally{loading.current=false;setBusy(false);}};
  const diff=state&&"before" in state?changedFields(state.before.event??{},state.after.event??{}):[];
  return <details className="comparison disclosure-workbench" onToggle={e=>{if(e.currentTarget.open&&!state&&!busy)void load();}}><summary><span className="comparison-summary-copy"><span>사건 버전 비교</span><small>저장된 원문 기준</small></span></summary>
    <p className="muted small">같은 사건의 다른 분석 기록에서 실제로 저장된 항목만 비교해요. 변경이 없는 원문 항목은 제외해요.</p>
    {busy&&<p role="status">비교할 사건 기록을 찾고 있어요.</p>}
    {state&&"error" in state&&<ErrorBox message={state.error}/>}
    {state&&"message" in state&&<p>{state.message}</p>}
    {state&&"before" in state&&<><p className="comparison-version">v{state.before.event_version} → v{state.after.event_version} · {diff.length}개 항목 변경</p>{diff.length?diff.map(v=><section className="version-field" key={v.key}><h4>{v.label}</h4><div className="comparison-grid"><div className="version-before"><small>이전 v{state.before.event_version}</small><p>{v.before||"기록 없음"}</p></div><div className="version-after"><small>이후 v{state.after.event_version}</small><p>{v.after||"기록 없음"}</p></div></div></section>):<p>비교 대상 항목에 기록된 차이가 없어요. 다른 항목이나 실제 판단 변화까지 없다는 뜻은 아니에요.</p>}</>}
    {!busy&&<button className="secondary comparison-refresh" onClick={load}>비교 기록 다시 확인</button>}
  </details>;
}
