import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AssessmentComparison, EventVersionComparison, changedFields, comparisonSections } from "../components/ReviewComparison";
import { directPdfPage } from "../components/ReviewDocument";
import { ApiError, errorText } from "../api";
const response=(v:unknown)=>Promise.resolve(new Response(JSON.stringify(v),{status:200,headers:{"Content-Type":"application/json"}}));
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
describe("검토 테이블 비교와 원문",()=>{
  it("실제 제목 아래의 보고서 문구만 추출하고 원문을 생성하지 않는다",()=>{
    expect(comparisonSections("# 보고서\n## 기존 문서와의 차이\n기존 문구 [[D1]]\n## 조사 범위\n기타\n## 개선대책 검토 초안\n예방 문구")).toEqual([{title:"기존 문서와의 차이",text:"기존 문구 [[D1]]"},{title:"개선대책 검토 초안",text:"예방 문구"}]);
    expect(comparisonSections("# 보고서\n일반 본문")).toEqual([]);
  });
  it("변경된 실제 필드만 비교한다",()=>{
    expect(changedFields({title:"사건",summary:"이전",hazard_types:["추락"]},{title:"사건",summary:"정정",hazard_types:["추락"]})).toEqual([{key:"summary",label:"사건 요약",before:"이전",after:"정정"}]);
  });
  it("검토 문서 조회는 펼치기 전에는 발생하지 않고 현재 등록 자료를 직접 선택한다",async()=>{
    const f=vi.fn(()=>response({assessments:[{assessment_id:"a1",title:"기존 비계 기준",updated_at:"2026-12-14",body:{controls:["안전난간 점검"]}}]}));vi.stubGlobal("fetch",f);
    const {container}=render(<AssessmentComparison user="u" markdown={"## 개선대책 검토 초안\n저장된 권고"}/>);
    expect(f).not.toHaveBeenCalled();const details=container.querySelector("details")!;details.open=true;fireEvent(details,new Event("toggle"));
    fireEvent.click(await screen.findByRole("button",{name:"기존 비계 기준"}));expect(screen.getByText("안전난간 점검")).toBeInTheDocument();expect(screen.getByText("저장된 권고")).toBeInTheDocument();expect(f).toHaveBeenCalledTimes(1);
  });
  it("다른 사건은 비교하지 않고 같은 사건의 저장 원문만 조회한다",async()=>{
    const f=vi.fn((url:string)=>response(url.endsWith("/runs")?[{run_id:"r0",event_id:"e",event_version:1},{run_id:"other",event_id:"other",event_version:2}]:url.endsWith("/r0")?{event_id:"e",event_version:1,event:{summary:"이전 원문"}}:{event_id:"e",event_version:2,event:{summary:"정정 원문"}}));vi.stubGlobal("fetch",f);
    const {container}=render(<EventVersionComparison user="u" eventId="e" version={2} runId="r2"/>);expect(f).not.toHaveBeenCalled();const details=container.querySelector("details")!;details.open=true;fireEvent(details,new Event("toggle"));
    expect(await screen.findByText("이전 원문")).toBeInTheDocument();expect(screen.getByText("정정 원문")).toBeInTheDocument();expect(f.mock.calls.every(([url])=>!url.endsWith("/other"))).toBe(true);
  });
  it("다른 버전이 없으면 원문을 추정하지 않는다",async()=>{
    const f=vi.fn(()=>response([]));vi.stubGlobal("fetch",f);const {container}=render(<EventVersionComparison user="u" eventId="e" version={2} runId="r2"/>);const details=container.querySelector("details")!;details.open=true;fireEvent(details,new Event("toggle"));expect(await screen.findByText(/저장된 다른 버전의 분석 기록이 없어요/)).toBeInTheDocument();await waitFor(()=>expect(f).toHaveBeenCalledTimes(1));
  });
  it("직접 HTTPS PDF 주소와 유효한 페이지 번호만 허용한다",()=>{
    expect(directPdfPage("https://example.org/doc.pdf?x=1",2)).toBe("https://example.org/doc.pdf?x=1#page=2");expect(directPdfPage("https://example.org/article",2)).toBeNull();expect(directPdfPage("javascript:alert(1)",2)).toBeNull();expect(directPdfPage("https://example.org/doc.pdf",0)).toBeNull();
  });
  it("사용자 오류 안내와 서버 진단을 함께 보존한다",()=>{
    const msg=errorText(new ApiError(409,"ALREADY_DECIDED","원본 서버 안내"));expect(msg).toContain("이미 처리된 요청");expect(msg).toContain("원본 서버 안내 (ALREADY_DECIDED)");
  });
});
