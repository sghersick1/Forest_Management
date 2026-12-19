export type DocumentBlock = {
  id?: string;
  type?: string;
  props?: Record<string, unknown>;
  content?: unknown;
  children?: unknown[];
};

export function isDocumentBlock(value: unknown): value is DocumentBlock {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export const featureTemplate = [
  { type: "heading", props: { level: 2 }, content: "Current Conditions" },
  { type: "paragraph" },
  { type: "heading", props: { level: 2 }, content: "Feature History" },
  { type: "paragraph" },
  { type: "heading", props: { level: 2 }, content: "Tree Species" },
  { type: "paragraph" },
  { type: "heading", props: { level: 2 }, content: "Management Recommendations" },
  { type: "paragraph" },
];

// Earlier builds inserted a copy of the map description into each document.
// Only omit that pair when it still matches the map and has no authored formatting or children.
export function featurePlanBlocks(content: unknown[], description: string): DocumentBlock[] {
  const blocks = content.filter(isDocumentBlock);
  const index = blocks.findIndex((block) => block.id === "feature-description");
  const paragraph = blocks[index];
  const heading = blocks[index - 1];
  if (paragraph?.type === "paragraph" && heading?.id === "feature-description-heading" &&
      heading.type === "heading" && hasDefaultDescriptionProps(heading) && hasDefaultDescriptionProps(paragraph) &&
      plainText(heading) === "Description" && plainText(paragraph) === description) {
    return [...blocks.slice(0, index - 1), ...blocks.slice(index + 1)];
  }
  return blocks;
}

function hasDefaultDescriptionProps(block: DocumentBlock) {
  const defaults: Record<string, unknown> = {
    textAlignment: "left",
    textColor: "default",
    backgroundColor: "default",
    ...(block.type === "heading" ? { level: 2, isToggleable: false } : {}),
  };
  return Object.entries(block.props ?? {}).every(([key, value]) =>
    Object.hasOwn(defaults, key) && defaults[key] === value,
  );
}

// Plain, unstyled paragraphs can be edited inline. Anything else stays read-only.
export function editableParagraphText(block: DocumentBlock): string | undefined {
  if (block.type !== "paragraph" || !hasDefaultDescriptionProps(block)) return;
  if (block.content === undefined) return block.children?.length ? undefined : "";
  return plainText(block);
}

// Writes edited paragraph text back as one unstyled text run. Empty text stores an empty list.
export function paragraphWithText(block: DocumentBlock, text: string): DocumentBlock {
  return { ...block, content: text ? [{ type: "text", text, styles: {} }] : [] };
}

function plainText(block: DocumentBlock): string | undefined {
  if (block.children?.length) return;
  if (typeof block.content === "string") return block.content;
  if (!Array.isArray(block.content)) return;
  let text = "";
  for (const item of block.content) {
    if (item?.type !== "text" || typeof item.text !== "string" || Object.keys(item.styles ?? {}).length) return;
    text += item.text;
  }
  return text;
}

type DocumentEntry = {
  block: DocumentBlock;
  section?: DocumentEntry[];
};

export function documentEntries(blocks: DocumentBlock[], collapsible: boolean): DocumentEntry[] {
  if (!collapsible) return blocks.map((block) => ({ block }));

  const entries: DocumentEntry[] = [];
  const stack: { level: number; section: DocumentEntry[] }[] = [];
  for (const block of blocks) {
    if (block.type !== "heading") {
      (stack.at(-1)?.section ?? entries).push({ block });
      continue;
    }

    const level = headingLevel(block);
    while (stack.length && stack.at(-1)!.level >= level) stack.pop();
    const section: DocumentEntry[] = [];
    (stack.at(-1)?.section ?? entries).push({ block, section });
    stack.push({ level, section });
  }
  return entries;
}

export function headingLevel(block: DocumentBlock): 1 | 2 | 3 | 4 | 5 | 6 {
  switch (block.props?.level) {
    case 2: return 2;
    case 3: return 3;
    case 4: return 4;
    case 5: return 5;
    case 6: return 6;
    default: return 1;
  }
}
