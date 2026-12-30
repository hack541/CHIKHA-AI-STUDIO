import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
}

interface CodeBlockCardProps {
  language: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
}

const CodeBlockCard: React.FC<CodeBlockCardProps> = ({
  language,
  code,
  copyLabel,
  copiedLabel,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via textarea for restricted WebViews
      try {
        const ta = document.createElement('textarea');
        ta.value = code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        // Ignore clipboard failure
      }
    }
  };

  return (
    <div
      dir="ltr"
      className="my-3 rounded-xl overflow-hidden border border-[var(--chikha-border)] bg-[var(--chikha-code-bg)] text-start"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#161227] border-b border-white/10">
        <span className="font-mono text-xs text-[#C8BED9] truncate">
          {language || 'text'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-[#E4DDF4] hover:bg-white/10 transition-colors min-h-[30px] whitespace-nowrap shrink-0"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5" />
          )}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-[#EFEBF8]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInlineNodes(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const pattern = /(`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\)|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={`ic_${keyIdx++}`}
          dir="ltr"
          className="inline-block px-1.5 py-0.5 rounded bg-[var(--chikha-bg-elevated)] border border-[var(--chikha-border)] font-mono text-[0.86em] text-[var(--chikha-accent-2)]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={`ln_${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[var(--chikha-accent)] underline underline-offset-2 hover:text-[var(--chikha-accent-2)] transition-colors break-words"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong
          key={`bd_${keyIdx++}`}
          className="font-semibold text-[var(--chikha-text-primary)]"
        >
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={`it_${keyIdx++}`} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      nodes.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function renderTextSegment(segment: string, baseKey: number): React.ReactNode[] {
  const lines = segment.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? 'text-lg font-bold mt-3 mb-1.5 text-[var(--chikha-text-primary)]'
          : level === 2
            ? 'text-base font-semibold mt-3 mb-1 text-[var(--chikha-text-primary)]'
            : 'text-sm font-semibold mt-2.5 mb-1 text-[var(--chikha-text-primary)]';
      elements.push(
        <div key={`h_${baseKey}_${i}`} className={cls}>
          {renderInlineNodes(headingMatch[2])}
        </div>,
      );
      i += 1;
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      elements.push(
        <hr key={`hr_${baseKey}_${i}`} className="my-3 border-[var(--chikha-border)]" />,
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      elements.push(
        <blockquote
          key={`bq_${baseKey}_${i}`}
          className="my-2.5 px-3.5 py-2 rounded-lg bg-[var(--chikha-bg-elevated)] border-s-2 border-[var(--chikha-accent)] text-[var(--chikha-text-secondary)] text-sm"
        >
          {renderInlineNodes(quoteLines.join(' '))}
        </blockquote>,
      );
      continue;
    }

    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }
      elements.push(
        <div
          key={`tbl_${baseKey}_${i}`}
          className="my-3 overflow-x-auto rounded-xl border border-[var(--chikha-border)]"
        >
          <table className="w-full text-start text-xs sm:text-sm border-collapse">
            <thead className="bg-[var(--chikha-bg-elevated)] text-[var(--chikha-text-primary)]">
              <tr>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    className="px-3 py-2 font-semibold border-b border-[var(--chikha-border)] text-start"
                  >
                    {renderInlineNodes(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b last:border-b-0 border-[var(--chikha-border)]"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 text-[var(--chikha-text-secondary)] tabular-nums"
                    >
                      {renderInlineNodes(r[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul
          key={`ul_${baseKey}_${i}`}
          className="my-2 ps-5 list-disc space-y-1 text-[var(--chikha-text-primary)]"
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineNodes(item)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol
          key={`ol_${baseKey}_${i}`}
          className="my-2 ps-5 list-decimal space-y-1 text-[var(--chikha-text-primary)]"
        >
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineNodes(item)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>\s?|-{3,}$|\*{3,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i]);
      i += 1;
    }
    elements.push(
      <p key={`p_${baseKey}_${i}`} className="my-1.5 leading-relaxed break-words">
        {renderInlineNodes(paraLines.join('\n'))}
      </p>,
    );
  }

  return elements;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
}) => {
  const parts: Array<{ type: 'text' | 'code'; value: string; lang?: string }> = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    parts.push({
      type: 'code',
      lang: match[1] || 'text',
      value: match[2].trimEnd(),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    const remainder = content.slice(lastIndex);
    const openFence = /```([a-zA-Z0-9_-]*)\n([\s\S]*)$/.exec(remainder);
    if (openFence) {
      const before = remainder.slice(0, openFence.index);
      if (before) parts.push({ type: 'text', value: before });
      parts.push({ type: 'code', lang: openFence[1] || 'text', value: openFence[2] });
    } else {
      parts.push({ type: 'text', value: remainder });
    }
  }

  return (
    <div
      dir="auto"
      className="text-[14.5px] leading-relaxed text-[var(--chikha-text-primary)] space-y-1"
    >
      {parts.map((part, idx) =>
        part.type === 'code' ? (
          <CodeBlockCard
            key={`cb_${idx}`}
            language={part.lang || 'text'}
            code={part.value}
            copyLabel={copyLabel}
            copiedLabel={copiedLabel}
          />
        ) : (
          <React.Fragment key={`txt_${idx}`}>
            {renderTextSegment(part.value, idx)}
          </React.Fragment>
        ),
      )}
    </div>
  );
};
