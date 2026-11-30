import { Fragment, type CSSProperties, type ReactNode } from "react";
import { documentEntries, headingLevel, isDocumentBlock, type DocumentBlock } from "./stand-document-blocks";
import "./stand-plan-renderer.css";

export function StandPlanRenderer({
  blocks,
  collapsible = false,
}: {
  blocks: DocumentBlock[];
  collapsible?: boolean;
}) {
  return (
    <div className={collapsible ? "stand-plan-text stand-plan-compact" : "stand-plan-text"}>
      <Entries entries={documentEntries(blocks, collapsible)} collapsible={collapsible} />
    </div>
  );
}

function Entries({ entries, collapsible }: {
  entries: ReturnType<typeof documentEntries>;
  collapsible: boolean;
}) {
  const output: ReactNode[] = [];
  for (let index = 0; index < entries.length;) {
    const { block, section } = entries[index];
    const key = block.id ?? index;
    const type = block.type;
    if (type === "bulletListItem" || type === "numberedListItem" || type === "checkListItem") {
      const items: ReactNode[] = [];
      const List = type === "numberedListItem" ? "ol" : "ul";
      while (index < entries.length && entries[index].block.type === type) {
        const item = entries[index].block;
        items.push(
          <li key={item.id ?? index} style={textStyle(item.props)} value={integer(item.props?.start)}>
            {type === "checkListItem" ? <span role="img" aria-label={item.props?.checked ? "Checked" : "Unchecked"}>{item.props?.checked ? "☑ " : "☐ "}</span> : null}
            {inline(item.content)}
            <Nested block={item} collapsible={collapsible} inList />
          </li>,
        );
        index++;
      }
      output.push(<List key={key} className={type === "checkListItem" ? "stand-plan-checklist" : undefined}>{items}</List>);
      continue;
    }

    output.push(
      section ? (
        <details key={key} className="stand-plan-section" data-heading-level={headingLevel(block)}>
          <summary style={textStyle(block.props)}>{inline(block.content, false) || "Untitled heading"}</summary>
          <div className="stand-plan-section-body">
            <Nested block={block} collapsible={collapsible} inList />
            <Entries entries={section} collapsible={collapsible} />
          </div>
        </details>
      ) : (
        <Fragment key={key}>
          <BlockContent block={block} collapsible={collapsible} />
          {type !== "toggleListItem" ? <Nested block={block} collapsible={collapsible} /> : null}
        </Fragment>
      ),
    );
    index++;
  }
  return output;
}

function Nested({ block, collapsible, inList = false }: {
  block: DocumentBlock;
  collapsible: boolean;
  inList?: boolean;
}) {
  const children = block.children?.filter(isDocumentBlock);
  if (!children?.length) return null;
  return (
    <div className={inList ? undefined : "stand-plan-nested"}>
      <Entries entries={documentEntries(children, collapsible)} collapsible={collapsible} />
    </div>
  );
}

function BlockContent({ block, collapsible }: { block: DocumentBlock; collapsible: boolean }) {
  const style = textStyle(block.props);
  const content = inline(block.content);
  switch (block.type) {
    case "heading": {
      const Heading = headingTags[headingLevel(block) - 1];
      return <Heading style={style}>{content}</Heading>;
    }
    case "quote": return <blockquote style={style}>{content}</blockquote>;
    case "codeBlock": return <pre><code>{content}</code></pre>;
    case "divider": return <hr />;
    case "toggleListItem":
      return (
        <details>
          <summary style={style}>{inline(block.content, false) || "Untitled toggle"}</summary>
          <Nested block={block} collapsible={collapsible} />
        </details>
      );
    case "table": return <PlanTable content={block.content} style={style} />;
    case "image":
    case "video":
    case "audio":
    case "file":
      return <Attachment type={block.type} props={block.props ?? {}} />;
    default:
      return <p style={style}>{content || <br />}</p>;
  }
}

const headingTags = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

function inline(content: unknown, links = true): ReactNode {
  if (typeof content === "string") return content;
  if (!Array.isArray(content) || !content.length) return null;

  return content.map((value, index) => {
    if (typeof value === "string") return value;
    const item = record(value);
    if (item.type === "link") {
      const label = inline(item.content, false);
      const href = links ? safeUrl(item.href) : undefined;
      return href ? <a key={index} href={href}>{label}</a> : <span key={index}>{label}</span>;
    }
    if (typeof item.text !== "string") return <Fragment key={index}>{inline(item.content, links)}</Fragment>;

    const marks = record(item.styles);
    let text: ReactNode = item.text;
    if (marks.code) text = <code>{text}</code>;
    if (marks.bold) text = <strong>{text}</strong>;
    if (marks.italic) text = <em>{text}</em>;
    if (marks.underline) text = <u>{text}</u>;
    if (marks.strike) text = <s>{text}</s>;
    return <span key={index} style={textStyle(marks)}>{text}</span>;
  });
}

function PlanTable({ content, style }: { content: unknown; style: CSSProperties }) {
  const table = record(content);
  if (!Array.isArray(table.rows)) return null;
  const headerRows = integer(table.headerRows) ?? 0;
  const headerCols = integer(table.headerCols) ?? 0;
  return (
    <div className="stand-plan-table">
      <table style={style}>
        <tbody>
          {table.rows.map((value, rowIndex) => {
            const { cells } = record(value);
            if (!Array.isArray(cells)) return null;
            let column = 0;
            return (
              <tr key={rowIndex}>
                {cells.map((cell, cellIndex) => {
                  const { props, content } = record(cell);
                  const attributes = record(props);
                  const span = integer(attributes.colspan);
                  const Cell = rowIndex < headerRows || column < headerCols ? "th" : "td";
                  column += span ?? 1;
                  return <Cell key={cellIndex} style={textStyle(attributes)} colSpan={span} rowSpan={integer(attributes.rowspan)}>{inline(Array.isArray(cell) ? cell : content)}</Cell>;
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Attachment({ type, props }: { type: "image" | "video" | "audio" | "file"; props: Record<string, unknown> }) {
  const name = typeof props.name === "string" && props.name ? props.name : type[0].toUpperCase() + type.slice(1);
  const caption = typeof props.caption === "string" ? props.caption : "";
  const url = safeUrl(props.url, false);
  const width = integer(props.previewWidth);
  let preview: ReactNode;
  if (!url) preview = name;
  else if (props.showPreview === false || type === "file") preview = <a href={url}>{name}</a>;
  // The saved URL can point to an arbitrary user-provided image host.
  // eslint-disable-next-line @next/next/no-img-element
  else if (type === "image") preview = <img src={url} alt={name} width={width} loading="lazy" referrerPolicy="no-referrer" />;
  else if (type === "video") preview = <video src={url} width={width} controls preload="none" aria-label={name} />;
  else preview = <audio src={url} controls preload="none" aria-label={name} />;

  return <figure style={textStyle(props)}>{preview}{caption ? <figcaption>{caption}</figcaption> : null}</figure>;
}

const colors: Record<string, readonly [string, string]> = {
  gray: ["#9b9a97", "#ebeced"],
  brown: ["#64473a", "#e9e5e3"],
  red: ["#e03e3e", "#fbe4e4"],
  orange: ["#d9730d", "#f6e9d9"],
  yellow: ["#dfab01", "#fbf3db"],
  green: ["#4d6461", "#ddedea"],
  blue: ["#0b6e99", "#ddebf1"],
  purple: ["#6940a5", "#eae4f2"],
  pink: ["#ad1a72", "#f4dfeb"],
};

function textStyle(props: Record<string, unknown> = {}): CSSProperties {
  const { textAlignment, textColor, backgroundColor } = props;
  return {
    color: typeof textColor === "string" ? colors[textColor]?.[0] : undefined,
    backgroundColor: typeof backgroundColor === "string" ? colors[backgroundColor]?.[1] : undefined,
    textAlign: textAlignment === "left" || textAlignment === "center" || textAlignment === "right" || textAlignment === "justify" ? textAlignment : undefined,
  };
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function integer(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function safeUrl(value: unknown, allowContactLinks = true) {
  if (typeof value !== "string" || !value.trim()) return;
  try {
    const { protocol } = new URL(value, "https://stand-plan.invalid");
    if (protocol === "http:" || protocol === "https:" ||
      (allowContactLinks && (protocol === "mailto:" || protocol === "tel:"))) return value;
  } catch {
    return;
  }
}
