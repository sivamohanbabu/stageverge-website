"use client";

import React from "react";

const KEYWORD_SET = new Set([
  "import",
  "export",
  "from",
  "const",
  "let",
  "var",
  "function",
  "return",
  "async",
  "await",
  "interface",
  "type",
  "if",
  "else",
  "for",
  "of",
  "while",
  "try",
  "finally",
  "catch",
  "def",
  "as",
  "in",
  "SELECT",
  "WITH",
  "FROM",
  "WHERE",
  "GROUP",
  "BY",
  "ORDER",
  "DESC",
  "AS",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
]);

function renderHighlightedLine(line: string, lineIndex: number): React.ReactNode {
  const trimmed = line.trim();
  if (trimmed.startsWith("//") || trimmed.startsWith("# ") || trimmed.startsWith("--")) {
    return <span className="tok-comment">{line}</span>;
  }

  const tokens = line.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`|\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+(?:\.\d+)?\b)/g);

  return tokens.map((part, idx) => {
    if (!part) return null;
    if (
      (part.startsWith('"') && part.endsWith('"')) ||
      (part.startsWith("'") && part.endsWith("'")) ||
      (part.startsWith("`") && part.endsWith("`"))
    ) {
      return (
        <span key={`${lineIndex}-${idx}`} className="tok-string">
          {part}
        </span>
      );
    }
    if (KEYWORD_SET.has(part)) {
      return (
        <span key={`${lineIndex}-${idx}`} className="tok-keyword">
          {part}
        </span>
      );
    }
    if (/^\d+(?:\.\d+)?$/.test(part)) {
      return (
        <span key={`${lineIndex}-${idx}`} className="tok-number">
          {part}
        </span>
      );
    }
    return <React.Fragment key={`${lineIndex}-${idx}`}>{part}</React.Fragment>;
  });
}

export function CodeViewer({
  content,
  maxLines,
}: {
  content: string;
  maxLines?: number;
}) {
  const allLines = content.split("\n");
  const lines = typeof maxLines === "number" ? allLines.slice(0, maxLines) : allLines;

  return (
    <div className="code-viewer" role="region" aria-label="Source code viewer">
      {lines.map((line, i) => (
        <div key={i} className="code-line">
          <span className="line-num">{i + 1}</span>
          <code className="line-text">{renderHighlightedLine(line || " ", i)}</code>
        </div>
      ))}
    </div>
  );
}
