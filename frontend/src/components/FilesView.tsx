import { useEffect, useState } from "react";
import { api, errorText } from "../api";
import type { WorkspaceFile } from "../types";
import { Empty, ErrorBox, Loading } from "./Badges";
import { Markdown } from "./Markdown";

const DESC: Record<string, string> = {
  "research.md": "자료 조사 AI의 메모",
  "evidence.json": "자료 조사 AI가 정리한 근거",
  "analysis.md": "위험 분석 AI의 검토 내용",
  "safety_report.md": "총괄 AI가 작성한 보고서 초안 (검증 전)",
};

/** 에이전트 작업공간(가상 파일시스템) 산출물. 서버가 허용한 파일 이름만 조회한다. */
export function FilesView({ user, runId, refreshKey }: { user: string; runId: string; refreshKey: number }) {
  const [files, setFiles] = useState<WorkspaceFile[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    api.files(user, runId).then((f) => {
      if (off) return;
      setFiles(f);
      setErr(null);
    }, (e) => !off && setErr(errorText(e)));
    return () => {
      off = true;
    };
  }, [user, runId, refreshKey]);

  useEffect(() => {
    if (!open) return;
    let off = false;
    setContent(null);
    api.file(user, runId, open).then((c) => {
      if (off) return;
      setContent(c);
      setErr(null);
    }, (e) => !off && setErr(errorText(e)));
    return () => {
      off = true;
    };
  }, [user, runId, open, refreshKey]);

  if (err) return <ErrorBox message={err} />;
  if (!files) return <Loading />;
  if (!files.length) return <Empty>이번 분석에서 만든 작업 문서가 없어요.</Empty>;
  return (
    <div className="files">
      <ul className="file-list" aria-label="작업공간 파일">
        {files.map((f) => (
          <li key={f.name}>
            <button className={open === f.name ? "link active" : "link"} onClick={() => setOpen(f.name)}>
              {f.name}
            </button>
            <span className="muted small">
              {" "}
              {f.bytes.toLocaleString()} B · {DESC[f.name]}
            </span>
          </li>
        ))}
      </ul>
      {open &&
        (content === null ? (
          <Loading />
        ) : open.endsWith(".md") ? (
          <Markdown text={content} />
        ) : (
          <pre className="file-content">{content}</pre>
        ))}
    </div>
  );
}
