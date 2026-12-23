"use client";

import { useEffect, useRef } from "react";
import katex from "katex";

export type HeadingItem = {
  id: string;
  text: string;
  level: number;
};

/**
 * Helper to convert heading text into clean HTML IDs
 */
export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

/**
 * Takes the chapter's stored HTML (which contains literal $...$ and $$...$$
 * math delimiters produced by the backend parsers) and renders it, replacing
 * every math span with KaTeX-rendered markup client-side.
 * Also dynamically attaches unique IDs and scroll offsets to all headings for TOC navigation.
 */
export default function ChapterContent({
  html,
  onHeadingsChange,
}: {
  html: string;
  onHeadingsChange?: (headings: HeadingItem[]) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // 1. Render KaTeX math equations
    containerRef.current.innerHTML = renderMath(html);

    // 2. Wrap tables in a horizontally scrollable container so wide tables stay contained
    const tables = containerRef.current.querySelectorAll("table");
    tables.forEach((table) => {
      if (table.parentElement?.classList.contains("chapter-table-wrapper")) return;
      const wrapper = document.createElement("div");
      wrapper.className = "chapter-table-wrapper custom-scrollbar";
      table.parentNode?.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });

    // 3. Attach unique IDs and scroll margins to all headings for sidebar navigation
    const headings = containerRef.current.querySelectorAll("h1, h2, h3, h4, h5, h6");
    const usedIds = new Map<string, number>();
    const items: HeadingItem[] = [];

    headings.forEach((heading, idx) => {
      const text = (heading.textContent || "").trim();
      const baseSlug = slugifyHeading(text) || `section-${idx + 1}`;
      const count = usedIds.get(baseSlug) || 0;
      usedIds.set(baseSlug, count + 1);
      const uniqueId = count === 0 ? baseSlug : `${baseSlug}-${count + 1}`;

      heading.id = uniqueId;
      heading.classList.add("scroll-mt-6");

      if (text) {
        items.push({
          id: uniqueId,
          text,
          level: Number(heading.tagName.slice(1)) || 2,
        });
      }
    });

    if (onHeadingsChange) {
      onHeadingsChange(items);
    }
  }, [html, onHeadingsChange]);

  return <div ref={containerRef} className="chapter-content" />;
}

function renderMath(html: string): string {
  // Display math: $$ ... $$
  let out = html.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => safeRender(expr, true));
  // Inline math: $ ... $ (avoid matching leftover $$ already replaced)
  out = out.replace(/\$([^\n]+?)\$/g, (_, expr) => safeRender(expr, false));
  return out;
}

function safeRender(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr.trim(), {
      throwOnError: false,
      displayMode,
    });
  } catch {
    return `<span class="text-red-500">[math error: ${expr}]</span>`;
  }
}