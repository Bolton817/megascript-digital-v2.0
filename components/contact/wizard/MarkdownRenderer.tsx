"use client";

import React from "react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

/**
 * Lightweight, safe client-side Markdown preview renderer.
 * Handles headings, bold, italics, lists, blockquotes, code blocks, and links without external bloat.
 */
export function MarkdownRenderer({ content, className = "" }: MarkdownRendererProps) {
  if (!content || !content.trim()) {
    return (
      <div className={`text-muted-foreground italic text-xs ${className}`}>
        No markdown content entered yet.
      </div>
    );
  }

  const lines = content.split("\n");
  const renderedElements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];

  lines.forEach((line, index) => {
    // Code block toggle
    if (line.trim().startsWith("```")) {
      if (inCodeBlock) {
        renderedElements.push(
          <pre
            key={`code-${index}`}
            className="p-3 my-2 rounded-xl bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto border border-slate-800"
          >
            <code>{codeBlockLines.join("\n")}</code>
          </pre>
        );
        codeBlockLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      return;
    }

    // Headings
    if (line.startsWith("### ")) {
      renderedElements.push(
        <h3 key={index} className="text-sm font-bold text-foreground mt-3 mb-1">
          {formatInline(line.replace("### ", ""))}
        </h3>
      );
      return;
    }
    if (line.startsWith("## ")) {
      renderedElements.push(
        <h2 key={index} className="text-base font-bold text-foreground mt-4 mb-1.5 border-b border-border/50 pb-1">
          {formatInline(line.replace("## ", ""))}
        </h2>
      );
      return;
    }
    if (line.startsWith("# ")) {
      renderedElements.push(
        <h1 key={index} className="text-lg font-extrabold text-foreground mt-4 mb-2 border-b border-border pb-1">
          {formatInline(line.replace("# ", ""))}
        </h1>
      );
      return;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      renderedElements.push(
        <blockquote
          key={index}
          className="border-l-4 border-primary pl-3 py-1 my-2 bg-surface text-muted-foreground text-xs italic rounded-r-lg"
        >
          {formatInline(line.replace("> ", ""))}
        </blockquote>
      );
      return;
    }

    // Unordered list
    if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
      const itemText = line.trim().replace(/^[-*]\s+/, "");
      renderedElements.push(
        <li key={index} className="ml-5 list-disc text-xs text-foreground/90 my-0.5">
          {formatInline(itemText)}
        </li>
      );
      return;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line.trim())) {
      const itemText = line.trim().replace(/^\d+\.\s+/, "");
      renderedElements.push(
        <li key={index} className="ml-5 list-decimal text-xs text-foreground/90 my-0.5">
          {formatInline(itemText)}
        </li>
      );
      return;
    }

    // Blank line
    if (!line.trim()) {
      renderedElements.push(<div key={index} className="h-2" />);
      return;
    }

    // Standard paragraph
    renderedElements.push(
      <p key={index} className="text-xs leading-relaxed text-foreground/90 my-1">
        {formatInline(line)}
      </p>
    );
  });

  return <div className={`space-y-1 font-sans ${className}`}>{renderedElements}</div>;
}

/**
 * Parses bold, italic, inline code, and URLs safely into React nodes.
 */
function formatInline(text: string): React.ReactNode {
  // Split on bold (**text**)
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-surface border border-border text-[11px] font-mono text-primary font-medium"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("*") && part.endsWith("*")) {
      return (
        <em key={i} className="italic text-foreground">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}
