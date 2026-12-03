import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { documentEntries, standPlanBlocks, type DocumentBlock } from "./stand-document-blocks";
import { StandPlanRenderer } from "./stand-plan-renderer";

function heading(id: string, level: number): DocumentBlock {
  return { id, type: "heading", props: { level }, content: id };
}

function paragraph(id: string): DocumentBlock {
  return { id, type: "paragraph", content: id };
}

describe("stand plan sections", () => {
  it("keeps the document order across nested headings, skipped levels, and top-level siblings", () => {
    const introduction = paragraph("Introduction");
    const conditions = heading("Conditions", 1);
    const species = heading("Species", 3);
    const oak = paragraph("Mostly oak");
    const history = heading("History", 2);
    const actions = heading("Actions", 1);

    expect(documentEntries([introduction, conditions, species, oak, history, actions], true)).toEqual([
      { block: introduction },
      {
        block: conditions,
        section: [
          { block: species, section: [{ block: oak }] },
          { block: history, section: [] },
        ],
      },
      { block: actions, section: [] },
    ]);
  });

  it("omits only the unchanged duplicate map description from older stand documents", () => {
    const label = heading("stand-description-heading", 2);
    label.content = "Description";
    const description = { ...paragraph("stand-description"), content: "Oak slope" };
    const history = heading("History", 2);
    expect(standPlanBlocks([label, description, history], "Oak slope")).toEqual([history]);
    expect(standPlanBlocks([label, description, history], "Updated slope")).toEqual([label, description, history]);
    const edited = { ...label, props: { level: 1 } };
    expect(standPlanBlocks([edited, description], "Oak slope")).toEqual([edited, description]);
  });

  it("renders nested headings, inline styles, links, lists and table cells from the saved JSON", () => {
    const blocks: DocumentBlock[] = [
      heading("Current conditions", 1),
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Large oaks", styles: { bold: true, italic: true } },
          { type: "link", href: "https://example.org/stand", content: "Species notes" },
          { type: "link", href: "javascript:alert(1)", content: "Unsafe example" },
        ],
      },
      { type: "numberedListItem", content: "Thin eastern edge", props: { start: 3 }, children: [heading("Follow-up", 3)] },
      { type: "numberedListItem", content: "Inspect regrowth" },
      {
        type: "table",
        content: { headerRows: 1, rows: [
          { cells: [[{ type: "text", text: "Species" }]] },
          { cells: [{ type: "tableCell", props: { colspan: 2 }, content: "Oak" }] },
        ] },
      },
    ];
    const html = renderToStaticMarkup(createElement(StandPlanRenderer, { blocks, collapsible: true }));

    expect(html.match(/<details/g)).toHaveLength(2);
    expect(html).toContain('data-heading-level="1"><summary>Current conditions</summary>');
    expect(html).toContain('data-heading-level="3"><summary>Follow-up</summary>');
    expect(html).toContain("<em><strong>Large oaks</strong></em>");
    expect(html).toContain('<a href="https://example.org/stand">Species notes</a>');
    expect(html).toContain("<span>Unsafe example</span>");
    expect(html).not.toContain("javascript:");
    expect(html.match(/<ol>/g)).toHaveLength(1);
    expect(html).toContain('<li value="3">Thin eastern edge');
    expect(html).toContain("<th><span>Species</span></th>");
    expect(html).toContain('<td colSpan="2">Oak</td>');
    expect(renderToStaticMarkup(createElement(StandPlanRenderer, { blocks }))).toContain("<h1>Current conditions</h1>");
  });
});
