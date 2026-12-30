import React, { useState } from 'react';
import { Check, Code2, Copy, Eye } from 'lucide-react';
import { isPreviewableLanguage } from '../services/storageService';

interface MarkdownRendererProps {
  content: string;
  onOpenInCode?: (code: string, language: string) => void;
  onOpenInPreview?: (code: string, language: string) => void;
  copyLabel?: string;
  copiedLabel?: string;
  openCodeLabel?: string;
  previewLabel?: string;
}

interface CodeBlockCardProps {
  language: string;
  code: string;
  onOpenInCode?: (code: string, language: string) => void;
  onOpenInPreview?: (code: string, language: string) => void;
  copyLabel: string;
  copiedLabel: string;
  openCodeLabel: string;
  previewLabel: string;
}

const CodeBlockCard: React.FC<CodeBlockCardProps> = ({
  language,
  code,
  onOpenInCode,
  onOpenInPreview,
  copyLabel,
  copiedLabel,
  openCodeLabel,
  previewLabel,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const canPreview = isPreviewableLanguage(language);

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-[var(--chikha-border)] bg-[#09070F]">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#130E1D] border-b border-[var(--chikha-border)]">
        <span className="font-mono text-xs text-[#C8BED9] truncate">
          {language || 'text'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {canPreview && onOpenInPreview && (
            <button
              type="button"
              onClick={() => onOpenInPreview(code, language)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#EC4899] hover:bg-[#EC4899]/10 transition-colors min-h-[32px] whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewLabel}</span>
            </button>
          )}
          {onOpenInCode && (
            <button
              type="button"
              onClick={() => onOpenInCode(code, language || 'text')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C8BED9] hover:text-white hover:bg-white/5 transition-colors min-h-[32px] whitespace-nowrap shrink-0"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{openCodeLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#C8BED9] hover:text-white hover:bg-white/5 transition-colors min-h-[32px] whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? copiedLabel : copyLabel}</span>
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-[#EAE4F5]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInlineNodes(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches `code`, [label](url), **bold**, *italic*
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
          className="px-1.5 py-0.5 rounded bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] font-mono text-[0.86em] text-[#EC4899]"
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
            className="text-[#A855F7] underline underline-offset-2 hover:text-[#EC4899] transition-colors break-words"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={`bd_${keyIdx++}`} className="font-semibold text-[var(--chikha-text-primary)]">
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

function renderTextSegment(
  segment: string,
  baseKey: number,
): React.ReactNode[] {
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

    // Headings
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const content = renderInlineNodes(headingMatch[2]);
      const cls =
        level === 1
          ? 'text-lg font-display font-bold mt-3 mb-1.5 text-[var(--chikha-text-primary)]'
          : level === 2
            ? 'text-base font-display font-semibold mt-3 mb-1 text-[var(--chikha-text-primary)]'
            : 'text-sm font-display font-semibold mt-2.5 mb-1 text-[var(--chikha-text-primary)]';
      elements.push(
        <div key={`h_${baseKey}_${i}`} className={cls}>
          {content}
        </div>,
      );
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      elements.push(
        <hr key={`hr_${baseKey}_${i}`} className="my-3 border-[var(--chikha-border)]" />,
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      elements.push(
        <blockquote
          key={`bq_${baseKey}_${i}`}
          className="my-2.5 px-3.5 py-2 rounded-lg bg-[var(--chikha-bg-secondary)] border border-[var(--chikha-border)] text-[var(--chikha-text-secondary)] text-sm italic"
        >
          {renderInlineNodes(quoteLines.join(' '))}
        </blockquote>,
      );
      continue;
    }

    // Markdown Table
    if (trimmed.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1].trim())) {
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const headers = parseRow(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }
      elements.push(
        <div key={`tbl_${baseKey}_${i}`} className="my-3 overflow-x-auto rounded-xl border border-[var(--chikha-border)]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className="bg-[var(--chikha-bg-secondary)] text-[var(--chikha-text-primary)]">
              <tr>
                {headers.map((h, idx) => (
                  <th key={idx} className="px-3 py-2 font-semibold border-b border-[var(--chikha-border)]">
                    {renderInlineNodes(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="border-b last:border-b-0 border-[var(--chikha-border)]">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-[var(--chikha-text-secondary)] tabular-nums">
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

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*+]\s+/, ''));
        i += 1;
      }
      elements.push(
        <ul key={`ul_${baseKey}_${i}`} className="my-2 pl-5 list-disc space-y-1 text-[var(--chikha-text-primary)]">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineNodes(item)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      elements.push(
        <ol key={`ol_${baseKey}_${i}`} className="my-2 pl-5 list-decimal space-y-1 text-[var(--chikha-text-primary)]">
          {items.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineNodes(item)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph (gather contiguous non-special lines)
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
  onOpenInCode,
  onOpenInPreview,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
  openCodeLabel = 'Open in Code',
  previewLabel = 'Preview',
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
    // Handle unclosed streaming fence gracefully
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
    <div className="text-[15px] leading-relaxed text-[var(--chikha-text-primary)] space-y-1">
      {parts.map((part, idx) =>
        part.type === 'code' ? (
          <CodeBlockCard
            key={`cb_${idx}`}
            language={part.lang || 'text'}
            code={part.value}
            onOpenInCode={onOpenInCode}
            onOpenInPreview={onOpenInPreview}
            copyLabel={copyLabel}
            copiedLabel={copiedLabel}
            openCodeLabel={openCodeLabel}
            previewLabel={previewLabel}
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
