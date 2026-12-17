import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * 안전한 Markdown 렌더링.
 * - react-markdown은 원시 HTML을 DOM으로 만들지 않는다(rehype-raw 미사용). <script> 등은 텍스트로 남거나 제거된다.
 * - URL은 http(s)/mailto/상대 경로만 허용한다. javascript:, data: 등은 빈 링크가 된다.
 * - 외부 링크는 새 탭 + noopener noreferrer.
 * 보고서 본문은 LLM 생성물(비신뢰 입력)이므로 이 컴포넌트로만 렌더링한다.
 */
const SAFE = /^(https?:|mailto:|#|\/(?!\/))/i;

export function safeUrl(url: string): string {
  const t = defaultUrlTransform(url);
  return t && SAFE.test(t) ? t : "";
}

type MdNode = { type: string; value?: string; url?: string; children?: MdNode[] };
const PREFIX = "#sm-source-";
// Change only ordinary text nodes, never code, links, or HTML. Original report/download stays unchanged.
function citationPlugin(ids: string[]) {
  return () => (tree: unknown) => {
    let occurrence = 0;
    const visit = (node: MdNode) => {
      if (!node.children || ["link", "linkReference", "code", "inlineCode", "html", "image"].includes(node.type)) return;
      node.children = node.children.flatMap(child => {
        if (child.type !== "text" || !child.value) { visit(child); return [child]; }
        const out: MdNode[] = []; let start = 0;
        for (const match of child.value.matchAll(/\[\[([A-Za-z0-9][A-Za-z0-9_.:-]{0,127})\]\]/g)) {
          const i = ids.indexOf(match[1]); if (i < 0) continue;
          const at = match.index ?? 0;
          if (at > start) out.push({type:"text",value:child.value.slice(start,at)});
          out.push({type:"link",url:PREFIX+encodeURIComponent(match[1])+"/"+(occurrence++),children:[{type:"text",value:`[${i+1}]`}]});
          start = at + match[0].length;
        }
        if (!start) return [child];
        if (start < child.value.length) out.push({type:"text",value:child.value.slice(start)});
        return out;
      });
    }; visit(tree as MdNode);
  };
}
export function Markdown({ text, citationIds = [], activeOccurrence, onCitation }: {
  text: string; citationIds?: string[]; activeOccurrence?: number; onCitation?: (id: string, from: HTMLElement) => void;
}) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, citationPlugin(citationIds)]}
        skipHtml
        urlTransform={safeUrl}
        components={{
          a: ({ href, children }) => {
            const chunk = citationIds.find(id => href?.startsWith(PREFIX + encodeURIComponent(id) + "/"));
            const occurrence = chunk ? Number(href?.slice((PREFIX + encodeURIComponent(chunk) + "/").length)) : NaN;
            if (chunk && Number.isSafeInteger(occurrence) && onCitation) return <button type="button" className={`inline-citation${occurrence === activeOccurrence ? " selected" : ""}`} aria-label={`근거 ${citationIds.indexOf(chunk)+1} 보기 (${chunk})`} aria-pressed={occurrence === activeOccurrence} data-occurrence={occurrence} onClick={e => onCitation(chunk, e.currentTarget)}>{children}</button>;
            return href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            );
          },
          img: ({ alt }) => <span className="muted">[이미지: {alt ?? "생략"}]</span>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
