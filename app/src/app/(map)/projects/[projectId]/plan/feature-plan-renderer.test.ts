import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { documentEntries, editableParagraphText, paragraphWithText, featurePlanBlocks, type DocumentBlock } from "./feature-document-blocks";
import { FeaturePlanRenderer } from "./feature-plan-renderer";

function heading(id: string, level: number): DocumentBlock {
  return { id, type: "heading", props: { level }, content: id };
}

function paragraph(id: string): DocumentBlock {
  return { id, type: "paragraph", content: id };
}

describe("feature plan paragraph editing", () => {
  it("edits only plain, unstyled paragraphs", () => {
    expect(editableParagraphText({ type: "paragraph" })).toBe("");
    expect(editableParagraphText(paragraph("Dry ridge"))).toBe("Dry ridge");
    expect(editableParagraphText({ type: "paragraph", content: [{ type: "text", text: "Bold", styles: { bold: true } }] })).toBeUndefined();
    expect(editableParagraphText({ type: "paragraph", props: { textColor: "red" }, content: "Red" })).toBeUndefined();
    expect(editableParagraphText(heading("Current conditions", 2))).toBeUndefined();
  });

  it("writes edited text as one plain run and clears empty text", () => {
    const block = paragraph("Dry ridge");
    expect(paragraphWithText(block, "Thinned")).toEqual({ ...block, content: [{ type: "text", text: "Thinned", styles: {} }] });
    expect(paragraphWithText(block, "")).toEqual({ ...block, content: [] });
  });

  it("selects an attribute card only for an editor context menu", () => {
    const blocks = [heading("Current conditions", 2), paragraph("Dry ridge")];
    const read = renderToStaticMarkup(createElement(FeaturePlanRenderer, { blocks, collapsible: true }));
    const open = renderToStaticMarkup(createElement(FeaturePlanRenderer, {
      blocks,
      collapsible: true,
      attributeActions: {
        onContextMenu: () => {},
        menuBlock: blocks[0],
        renaming: null,
        onRename: () => {},
        onRenameCancel: () => {},
      },
    }));
    expect(read).not.toContain('tabindex="-1"');
    expect(open).toContain('tabindex="-1"');
    expect(open).toContain("outline-none border-border-selected ");
  });

  it("renders an editable field only when an edit handler is given", () => {
    const blocks = [heading("Current conditions", 2), paragraph("Dry ridge")];
    const read = renderToStaticMarkup(createElement(FeaturePlanRenderer, { blocks, collapsible: true }));
    const edit = renderToStaticMarkup(createElement(FeaturePlanRenderer, { blocks, collapsible: true, onParagraphEdit: () => {} }));
    expect(read).not.toContain("<textarea");
    expect(edit).toContain('<textarea aria-label="Paragraph"');
    expect(edit).toContain(">Current conditions</p>");
  });
});

describe("feature plan sections", () => {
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

  it("omits only the unchanged duplicate map description from older feature documents", () => {
    const label = heading("feature-description-heading", 2);
    label.content = "Description";
    const description = { ...paragraph("feature-description"), content: "Oak slope" };
    const history = heading("History", 2);
    expect(featurePlanBlocks([label, description, history], "Oak slope")).toEqual([history]);
    expect(featurePlanBlocks([label, description, history], "Updated slope")).toEqual([label, description, history]);
    const edited = { ...label, props: { level: 1 } };
    expect(featurePlanBlocks([edited, description], "Oak slope")).toEqual([edited, description]);
  });

  it("renders nested headings, inline styles, links, lists and table cells from the saved JSON", () => {
    const blocks: DocumentBlock[] = [
      heading("Current conditions", 1),
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Large oaks", styles: { bold: true, italic: true } },
          { type: "link", href: "https://example.org/feature", content: "Species notes" },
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
    const html = renderToStaticMarkup(createElement(FeaturePlanRenderer, { blocks, collapsible: true }));

    expect(html).toContain("template-label-xs");
    expect(html).toContain(">Current conditions</p>");
    expect(html).toContain("<h3>Follow-up</h3>");
    expect(html).not.toContain("<details");
    expect(html).toContain("<em><strong>Large oaks</strong></em>");
    expect(html).toContain('<a href="https://example.org/feature">Species notes</a>');
    expect(html).toContain("<span>Unsafe example</span>");
    expect(html).not.toContain("javascript:");
    expect(html.match(/<ol>/g)).toHaveLength(1);
    expect(html).toContain('<li value="3">Thin eastern edge');
    expect(html).toContain("<th><span>Species</span></th>");
    expect(html).toContain('<td colSpan="2">Oak</td>');
    expect(renderToStaticMarkup(createElement(FeaturePlanRenderer, { blocks }))).toContain("<h1>Current conditions</h1>");
  });
});
