import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export type SelectOption = { value: string; label: string };

/** Shared select-only combobox: no native popup, no extra dependencies. */
export function SelectField({ label, options, value, onChange, className = "" }: {
  label: string; options: SelectOption[]; value: string; onChange: (value: string) => void; className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef({ text: "", time: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [keyboard, setKeyboard] = useState(false);
  const [placement, setPlacement] = useState({ up: false, height: 280 });
  const selected = Math.max(0, options.findIndex(o => o.value === value));
  const close = () => { setOpen(false); search.current.text = ""; };
  const place = () => {
    const r = trigger.current?.getBoundingClientRect();
    if (!r) return;
    const below = window.innerHeight - r.bottom - 14;
    const above = r.top - 14;
    const desired = Math.min(280, options.length * 44 + 10);
    const up = below < desired && above > below;
    setPlacement({ up, height: Math.max(0, Math.min(desired, up ? above : below)) });
  };
  const show = (index = selected) => { place(); setActive(index); setOpen(true); };
  const choose = (index: number) => { if (options[index]) onChange(options[index].value); close(); trigger.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const resize = () => setOpen(false);
    const scroll = (e: Event) => { if (!(e.target instanceof Node) || !list.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", scroll, true);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("resize", resize); window.removeEventListener("scroll", scroll, true); };
  }, [open]);
  useEffect(() => {
    if (!open || !list.current) return;
    const el = document.getElementById(`${id}-opt-${active}`);
    if (!el) return;
    const panel = list.current.getBoundingClientRect(), item = el.getBoundingClientRect();
    // Scroll only the popup; scrollIntoView can move the whole page.
    if (item.top < panel.top) list.current.scrollTop -= panel.top - item.top;
    else if (item.bottom > panel.bottom) list.current.scrollTop += item.bottom - panel.bottom;
  }, [open, active, id]);
  const keys = (e: KeyboardEvent<HTMLButtonElement>) => {
    setKeyboard(true);
    if (e.key === "Tab") { close(); return; }
    if (e.key === "Escape") { if (open) { e.preventDefault(); close(); } return; }
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      if (!open) { show(e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : selected); return; }
      if (e.key === "Enter" || e.key === " ") { choose(active); return; }
      setActive(i => e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : Math.max(0, Math.min(options.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey && !e.nativeEvent.isComposing) {
      const now = Date.now();
      search.current.text = (now - search.current.time < 700 ? search.current.text : "") + e.key.toLocaleLowerCase();
      search.current.time = now;
      const match = options.findIndex(o => o.label.toLocaleLowerCase().startsWith(search.current.text));
      if (match >= 0) { e.preventDefault(); if (open) setActive(match); else show(match); }
    }
  };
  return <div className={`shared-select ${className}`} ref={root}>
    <span id={`${id}-label`} className="select-label">{label}</span>
    <button ref={trigger} type="button" className="select-trigger" role="combobox" aria-labelledby={`${id}-label`} aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-haspopup="listbox" aria-activedescendant={open ? `${id}-opt-${active}` : undefined} onKeyDown={keys} onBlur={close} onClick={() => { setKeyboard(false); open ? close() : show(); }}>
      <span className="select-value" title={options[selected]?.label}>{options[selected]?.label ?? "선택"}</span><svg aria-hidden="true" className="chevron" viewBox="0 0 16 16" width="16" height="16" fill="none"><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </button>
    {open && <ul ref={list} className={`select-options ${placement.up ? "opens-up" : ""}`} style={{ maxHeight: placement.height }} role="listbox" id={`${id}-list`} aria-labelledby={`${id}-label`}>
      {options.map((o,i) => <li id={`${id}-opt-${i}`} key={o.value} role="option" aria-selected={i === selected} className={`${i === active ? (keyboard ? "focused " : "hovered ") : ""}${i === selected ? "chosen" : ""}`} onPointerMove={() => { setKeyboard(false); setActive(i); }} onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}><span>{o.label}</span><span aria-hidden="true" className="select-check">{i === selected ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="m3 8 3 3 7-7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg> : null}</span></li>)}
    </ul>}
  </div>;
}
