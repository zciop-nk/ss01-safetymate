import { useEffect, useState } from "react";
import { ApiError, api, errorText } from "../api";
import type { Report } from "../types";
import { Empty, ErrorBox, Loading } from "./Badges";
import { ReviewDocument } from "./ReviewDocument";

export function ReportView({ user, runId, refreshKey, decision, hasReport }: {
  user: string; runId: string; refreshKey: number; decision: string | null; hasReport: boolean;
}) {
  const [report, setReport] = useState<Report | null | "none">(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let off = false;
    setErr(null);
    if (!hasReport) {          // 보고서가 없는 실행(SILENT·진행 중)은 요청하지 않는다(불필요한 404 방지)
      setReport("none");
      return;
    }
    api.report(user, runId).then(
      (r) => !off && setReport(r),
      (e) => {
        if (off) return;
        if (e instanceof ApiError && e.status === 404) setReport("none");
        else setErr(errorText(e));
      },
    );
    return () => {
      off = true;
    };
  }, [user, runId, refreshKey, hasReport]);

  if (err) return <ErrorBox message={err} />;
  if (report === null) return <Loading />;
  if (report === "none")
    return (
      <Empty>
        {decision === "SILENT"
          ? "추가 알림이 필요하지 않다고 판단해 보고서를 만들지 않았어요. 판단 이유는 분석 요약에서 확인할 수 있어요."
          : "아직 작성된 보고서가 없어요. 분석이 끝나면 확인할 수 있어요."}
      </Empty>
    );
  return <ReviewDocument key={`${user}:${runId}`} user={user} runId={runId} refreshKey={refreshKey} markdown={report.markdown} validation={report.validation}/>;
}
