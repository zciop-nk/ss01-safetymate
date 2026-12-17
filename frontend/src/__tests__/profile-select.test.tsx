import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfileSelect } from "../components/ProfileSelect";

const profiles = [
  { user_id: "u-construction", display_name: "건설현장 안전관리자 (합성)", industry: "construction" },
  { user_id: "u-manufacturing", display_name: "제조공장 안전관리자 (합성)", industry: "manufacturing" },
];

describe("ProfileSelect", () => {
  it("키보드로 열고 이동하고 선택하며 포커스를 돌려준다", () => {
    const onChange = vi.fn();
    render(<ProfileSelect profiles={profiles} value="u-construction" onChange={onChange} />);
    const trigger = screen.getByRole("combobox");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("option", { name: /건설현장/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("u-manufacturing");
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
  it("Escape와 외부 클릭은 값 변경 없이 닫는다", () => {
    const onChange = vi.fn();
    render(<ProfileSelect profiles={profiles} value="u-construction" onChange={onChange} />);
    const trigger = screen.getByRole("combobox");
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
