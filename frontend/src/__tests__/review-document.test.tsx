import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReviewDocument } from "../components/ReviewDocument";
import type { EvidenceRow } from "../types";
const a: EvidenceRow = {chunk_id:"D05-p001-c00", rank:1, score:0.57, query:"안전난간",document_id:"D05",page:1,text:"상부난간대 설치 기준",title:"안전난간 자료",publisher:null,category:null,source_url:"https://example.org/doc.pdf",cited:true};
const b: EvidenceRow = {...a, chunk_id:"D13-p002-c00", rank:2, document_id:"D13",page:2,title:"추락 방지 자료",text:"추락 방지 발췌문",source_url:"javascript:alert(1)"};
const stub = (rows: unknown) => vi.stubGlobal("fetch",vi.fn(() => Promise.resolve(new Response(JSON.stringify(rows),{status:200,headers:{"Content-Type":"application/json"}}))));
afterEach(() => {vi.restoreAllMocks();vi.unstubAllGlobals();});
describe("검토 테이블",()=>{
  it("보고서를 유지하면서 정확한 chunk_id의 실제 발췌문으로 이동하고 원래 인용으로 돌아온다",async()=>{
    stub([a,b]);
    render(<ReviewDocument user="u" runId="r" markdown={"첫 문장 [[D05-p001-c00]]\n\n다음 문장 [[D13-p002-c00]]"}/>);
    await screen.findByText(a.title);
    expect(screen.queryByText(a.text)).toBeNull();
    expect(screen.getByRole("button",{name:/근거 1 보기/})).toHaveAttribute("aria-pressed","false");
    fireEvent.click(screen.getByRole("button",{name:/근거 2 보기/}));
    expect(await screen.findByText(b.text)).toBeInTheDocument();
    expect(screen.getByText(/첫 문장/)).toBeInTheDocument();
    expect(screen.queryByRole("link",{name:/공식 자료 원문/})).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"읽던 문장으로"}));
    expect(screen.getByRole("button",{name:/근거 2 보기/})).toHaveFocus();
  });
  it("존재하지 않는 인용에는 다른 근거를 대신 표시하지 않는다",async()=>{
    stub([a]);
    render(<ReviewDocument user="u" runId="r" markdown="미확인 인용 [[D99-p001-c00]]"/>);
    fireEvent.click(screen.getByRole("button",{name:/근거 1 보기/}));
    expect(await screen.findByText(/일치하는 저장 근거를 찾지 못했어요/)).toBeInTheDocument();
    expect(screen.queryByText(a.text)).toBeNull();
  });
  it("같은 근거를 여러 번 인용해도 클릭한 한 위치만 강조하고 복귀 시 해제한다", async()=>{
    stub([a,b]);
    render(<ReviewDocument user="u" runId="r" markdown={"첫 문장 [[D05-p001-c00]]\n\n다음 문장 [[D05-p001-c00]]"}/>);
    await screen.findByText(a.title);
    const links=screen.getAllByRole("button",{name:/근거 1 보기/});
    expect(links.every(v=>v.getAttribute("aria-pressed")==="false")).toBe(true);
    fireEvent.click(links[1]);
    expect(await screen.findByText(a.text)).toBeInTheDocument();
    const selectedLinks=screen.getAllByRole("button",{name:/근거 1 보기/});
    expect(selectedLinks[0]).toHaveAttribute("aria-pressed","false");
    expect(selectedLinks[1]).toHaveAttribute("aria-pressed","true");
    fireEvent.click(screen.getByRole("button",{name:"읽던 문장으로"}));
    const returnedLinks=screen.getAllByRole("button",{name:/근거 1 보기/});
    expect(returnedLinks[1]).toHaveAttribute("aria-pressed","false");
    expect(returnedLinks[1]).toHaveFocus();
  });
  it("인용과 검색만 된 자료를 분리한다",async()=>{
    stub([a,{...b,cited:false}]);
    render(<ReviewDocument user="u" runId="r" markdown="본문 [[D05-p001-c00]]"/>);
    expect(await screen.findByText("그 외 검색 자료 1개")).toBeInTheDocument();
    expect(screen.getByText(a.title)).toBeInTheDocument();
  });
  it("근거를 가져오지 못해도 보고서는 읽을 수 있고 재시도는 GET만 한다",async()=>{
    const f=vi.fn(()=>Promise.reject(new Error("offline")));vi.stubGlobal("fetch",f);
    render(<ReviewDocument user="u" runId="r" markdown="보고서 내용 [[D05-p001-c00]]"/>);
    expect(await screen.findByText(/근거를 불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.getByText(/보고서 내용/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button",{name:"다시 시도"}));
    await waitFor(()=>expect(f).toHaveBeenCalledTimes(2));
  });
  it("핵심 검토 위치로 이동해도 원문과 인용을 유지한다", async()=>{
    stub([a]);
    render(<ReviewDocument user="u" runId="r" markdown={"# 보고서\n\n## 기존 문서와의 차이\n\n기존 문구 [[D05-p001-c00]]\n\n## 개선 대책\n\n저장된 대책"}/>);
    const nav = await screen.findByRole("navigation", {name:"핵심 검토 위치"});
    const jump = Array.from(nav.querySelectorAll("button")).find(b=>b.textContent?.includes("개선 대책"))!;
    fireEvent.click(jump);
    expect(screen.getByRole("heading",{name:"개선 대책"})).toHaveFocus();
    expect(screen.getByText("저장된 대책")).toBeInTheDocument();
    expect(screen.getByRole("button",{name:/근거 1 보기/})).toBeInTheDocument();
  });
});
