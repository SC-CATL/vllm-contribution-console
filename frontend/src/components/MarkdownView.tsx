import { createElement, Fragment, type ReactNode } from "react";

const LIST_ITEM_RE = /^\s*(?:([-*+])|(\d+)\.)\s+(.*)$/;
const TASK_RE = /^\[( |x|X)\]\s+(.*)$/;
const TABLE_SEP_CELL_RE = /^:?-{2,}:?$/;

function isTableSeparator(line: string): boolean {
  if (!line || !line.includes("-")) return false;
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => TABLE_SEP_CELL_RE.test(cell));
}

function splitTableRow(line: string): string[] {
  let value = line.trim();
  if (value.startsWith("|")) value = value.slice(1);
  if (value.endsWith("|")) value = value.slice(0, -1);
  return value.split("|").map((cell) => cell.trim());
}

function isFence(line: string): RegExpMatchArray | null {
  return line.match(/^\s*```\s*([^\s`]*)\s*$/);
}

function isHeading(line: string): RegExpMatchArray | null {
  return line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
}

function isHr(line: string): boolean {
  return /^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line);
}

function isList(line: string): RegExpMatchArray | null {
  return line.match(LIST_ITEM_RE);
}

function isTableStart(lines: string[], index: number): boolean {
  if (index + 1 >= lines.length) return false;
  return lines[index].includes("|") && isTableSeparator(lines[index + 1]);
}

function isBlockStart(lines: string[], index: number): boolean {
  const line = lines[index];
  return (
    isFence(line) !== null ||
    isHeading(line) !== null ||
    isHr(line) ||
    /^\s*>/.test(line) ||
    isList(line) !== null ||
    isTableStart(lines, index)
  );
}

function slugify(text: string): string {
  return text
    .replace(/[`*_~[\]()#]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function joinSoftLines(lines: string[]): string {
  let result = "";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (!result) {
      result = line;
      continue;
    }
    const lastChar = result.slice(-1);
    const firstChar = line.slice(0, 1);
    const noSpace =
      /[\u3000-\u9fff\uff00-\uffef]/.test(lastChar) ||
      /[\u3000-\u9fff\uff00-\uffef]/.test(firstChar);
    result += noSpace ? line : ` ${line}`;
  }
  return result;
}

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (/^(https?:|mailto:|#|\/|\.\.?\/)/i.test(trimmed)) return trimmed;
  return "#";
}

function isExternal(href: string): boolean {
  return /^https?:/i.test(href);
}

function renderInline(text: string, keyPrefix = "i"): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`+)([\s\S]*?)\1|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\*([^*\n]+?)\*|(https?:\/\/[^\s<]*[^\s<.,;:!?)])/g;
  let lastIndex = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const key = `${keyPrefix}-${index++}`;
    if (match[1]) {
      nodes.push(<code key={key}>{match[2]}</code>);
    } else if (match[3] !== undefined) {
      const href = safeHref(match[4]);
      nodes.push(
        <a
          key={key}
          href={href}
          target={isExternal(href) ? "_blank" : undefined}
          rel={isExternal(href) ? "noopener noreferrer" : undefined}
        >
          {renderInline(match[3], `${key}-l`)}
        </a>,
      );
    } else if (match[5] !== undefined) {
      nodes.push(
        <strong key={key}>{renderInline(match[5], `${key}-b`)}</strong>,
      );
    } else if (match[6] !== undefined) {
      nodes.push(
        <strong key={key}>{renderInline(match[6], `${key}-b`)}</strong>,
      );
    } else if (match[7] !== undefined) {
      nodes.push(<em key={key}>{renderInline(match[7], `${key}-e`)}</em>);
    } else if (match[8]) {
      nodes.push(
        <a key={key} href={match[8]} target="_blank" rel="noopener noreferrer">
          {match[8]}
        </a>,
      );
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function renderList(
  lines: string[],
  startIndex: number,
  keyPrefix: string,
): { node: ReactNode; nextIndex: number } {
  const first = lines[startIndex].match(LIST_ITEM_RE)!;
  const ordered = Boolean(first[2]);
  const start = ordered ? Number(first[2]) : undefined;
  const items: { text: string; checked: boolean | null }[] = [];
  let index = startIndex;

  while (index < lines.length) {
    const line = lines[index];
    const match = line.match(LIST_ITEM_RE);
    if (match) {
      let text = match[3];
      let checked: boolean | null = null;
      const task = text.match(TASK_RE);
      if (task) {
        checked = task[1].toLowerCase() === "x";
        text = task[2];
      }
      const continuation: string[] = [text];
      index += 1;
      while (
        index < lines.length &&
        lines[index].trim() &&
        !isList(lines[index]) &&
        !isFence(lines[index]) &&
        !isHeading(lines[index]) &&
        !/^\s*>/.test(lines[index])
      ) {
        continuation.push(lines[index].trim());
        index += 1;
      }
      items.push({ text: joinSoftLines(continuation), checked });
      continue;
    }
    if (!line.trim()) {
      let lookahead = index + 1;
      while (lookahead < lines.length && !lines[lookahead].trim()) {
        lookahead += 1;
      }
      if (lookahead < lines.length && isList(lines[lookahead])) {
        index = lookahead;
        continue;
      }
      break;
    }
    break;
  }

  const children = items.map((item, itemIndex) => {
    const key = `${keyPrefix}-li-${itemIndex}`;
    if (item.checked !== null) {
      return (
        <li key={key} className="md-task-item">
          <span
            className={`md-checkbox${item.checked ? " is-checked" : ""}`}
            aria-hidden="true"
          >
            {item.checked ? "✓" : ""}
          </span>
          <span>{renderInline(item.text, key)}</span>
        </li>
      );
    }
    return <li key={key}>{renderInline(item.text, key)}</li>;
  });

  const node = ordered ? (
    <ol key={keyPrefix} start={start && start !== 1 ? start : undefined}>
      {children}
    </ol>
  ) : (
    <ul key={keyPrefix}>{children}</ul>
  );
  return { node, nextIndex: index };
}

function renderTable(
  lines: string[],
  startIndex: number,
  keyPrefix: string,
): { node: ReactNode; nextIndex: number } {
  const headers = splitTableRow(lines[startIndex]);
  let index = startIndex + 2;
  const rows: string[][] = [];
  while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
    rows.push(splitTableRow(lines[index]));
    index += 1;
  }
  return {
    node: (
      <div className="md-table-wrap" key={keyPrefix}>
        <table>
          <thead>
            <tr>
              {headers.map((cell, cellIndex) => (
                <th key={`${keyPrefix}-h-${cellIndex}`}>
                  {renderInline(cell, `${keyPrefix}-h-${cellIndex}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={`${keyPrefix}-r-${rowIndex}`}>
                {headers.map((_, cellIndex) => (
                  <td key={`${keyPrefix}-r-${rowIndex}-c-${cellIndex}`}>
                    {renderInline(
                      row[cellIndex] ?? "",
                      `${keyPrefix}-r-${rowIndex}-c-${cellIndex}`,
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ),
    nextIndex: index,
  };
}

function renderBlocks(lines: string[], keyPrefix = "md"): ReactNode[] {
  const nodes: ReactNode[] = [];
  let index = 0;
  let counter = 0;
  const nextKey = (kind: string) => `${keyPrefix}-${kind}-${counter++}`;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = isFence(line);
    if (fence) {
      const language = fence[1] ?? "";
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      nodes.push(
        <div className="md-code-block" key={nextKey("code")}>
          {language && <span className="md-code-lang">{language}</span>}
          <pre>
            <code>{codeLines.join("\n")}</code>
          </pre>
        </div>,
      );
      continue;
    }

    const heading = isHeading(line);
    if (heading) {
      const level = Math.min(6, heading[1].length);
      const text = heading[2];
      nodes.push(
        createElement(
          `h${level}`,
          {
            key: nextKey("h"),
            id: `md-${slugify(text)}`,
          },
          renderInline(text, nextKey("hi")),
        ),
      );
      index += 1;
      continue;
    }

    if (isHr(line)) {
      nodes.push(<hr key={nextKey("hr")} />);
      index += 1;
      continue;
    }

    if (isTableStart(lines, index)) {
      const table = renderTable(lines, index, nextKey("table"));
      nodes.push(table.node);
      index = table.nextIndex;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/, ""));
        index += 1;
      }
      nodes.push(
        <blockquote key={nextKey("quote")}>
          {renderBlocks(quoteLines, nextKey("quote"))}
        </blockquote>,
      );
      continue;
    }

    if (isList(line)) {
      const list = renderList(lines, index, nextKey("list"));
      nodes.push(list.node);
      index = list.nextIndex;
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !isBlockStart(lines, index)
    ) {
      paragraphLines.push(lines[index]);
      index += 1;
    }
    if (paragraphLines.length === 0) {
      paragraphLines.push(line);
      index += 1;
    }
    nodes.push(
      <p key={nextKey("p")}>{renderInline(joinSoftLines(paragraphLines), nextKey("pi"))}</p>,
    );
  }
  return nodes;
}

interface MarkdownViewProps {
  content: string;
  className?: string;
  compact?: boolean;
}

export function MarkdownView({
  content,
  className = "",
  compact = false,
}: MarkdownViewProps) {
  const normalized = (content ?? "").replace(/\r\n?/g, "\n");
  return (
    <div className={`markdown${compact ? " markdown-compact" : ""} ${className}`.trim()}>
      <Fragment>{renderBlocks(normalized.split("\n"))}</Fragment>
    </div>
  );
}
