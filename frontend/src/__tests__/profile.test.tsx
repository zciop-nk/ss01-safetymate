// 회귀 방지: 기존 위험성평가 body(jsonb 객체)를 React 자식으로 그려 프로필 화면 전체가 빈 화면이 됐다.
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfileView } from "../components/ProfileView";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ME = {
  profile: { user_id: "u-construction", display_name: "건설현장 안전관리자 (합성)", industry: "construction",
             equipment: ["시스템 비계"], synthetic: true },
  assessments: [
    { assessment_id: "A1", issue_key: "scaffold_fall", title: "비계 작업 위험성평가", status: "CURRENT",
      body: { hazards: ["작업발판 단부 추락"], controls: ["상부·중간 난간대 설치"], gaps_known: [], last_reviewed: "2026-03-15" },
      updated_at: "2026-12-12T01:00:00Z" },
    { assessment_id: "A2", issue_key: "deck", title: "데크플레이트", status: "RESOLVED",
      body: { hazards: ["데크플레이트 처짐"], resolution: { action: "보강 동바리", done: true } },
      updated_at: "2026-12-12T01:00:00Z" },
  ],
};

describe("프로필 화면", () => {
  it("기존 위험성평가 body(객체)를 항목별로 표시하고 화면이 깨지지 않는다", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(ME), {
      status: 200, headers: { "Content-Type": "application/json" } }))));
    render(<ProfileView user="u-construction" />);
    expect(await screen.findByText("비계 작업 위험성평가")).toBeInTheDocument();
    expect(screen.getByText("작업발판 단부 추락")).toBeInTheDocument();
    expect(screen.getByText("상부·중간 난간대 설치")).toBeInTheDocument();
    expect(screen.getAllByText("위험요인")).toHaveLength(2);
    expect(screen.getByText("없음")).toBeInTheDocument();            // 빈 목록(gaps_known)
    expect(screen.getByText(/보강 동바리/)).toBeInTheDocument();      // 중첩 객체(resolution)
    expect(screen.getByText("시스템 비계")).toBeInTheDocument();
  });
  it("주요 위험과 통제 대책을 같은 문서에 표시하고 세부 식별자는 펼쳐 확인할 수 있다", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(ME), {
      status: 200, headers: { "Content-Type": "application/json" } }))));
    render(<ProfileView user="u-construction" />);
    await screen.findByText("비계 작업 위험성평가");
    const item = screen.getByText("비계 작업 위험성평가").closest("li");
    expect(item).toHaveTextContent("작업발판 단부 추락");
    expect(item).toHaveTextContent("상부·중간 난간대 설치");
    const summary = screen.getByText("프로필 상세 정보");
    expect(summary.closest("details")).not.toHaveAttribute("open");
    fireEvent.click(summary);
    expect(screen.getByText("u-construction")).toBeInTheDocument();
  });

  it("위험성평가 문서는 처음에는 접혀 있고 직접 펼칠 수 있다", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response(JSON.stringify(ME), {
      status: 200, headers: { "Content-Type": "application/json" } }))));
    render(<ProfileView user="u-construction" />);
    const title = await screen.findByText("비계 작업 위험성평가");
    const disclosure = title.closest("details")!;
    expect(disclosure).not.toHaveAttribute("open");
    fireEvent.click(title.closest("summary")!);
    expect(disclosure).toHaveAttribute("open");
    expect(screen.getByText("상부·중간 난간대 설치")).toBeVisible();
  });
});
