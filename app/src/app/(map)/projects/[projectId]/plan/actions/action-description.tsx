"use client";

import { useState } from "react";
import { ParagraphField } from "@/app/components/texts/paragraph-field";

const descriptionClassName = "template-body-small whitespace-break-spaces break-words text-text-primary";

export function ActionDescription({ value }: { value: string }) {
  return value ? <p className={descriptionClassName}>{value}</p> : null;
}

export function ActionDescriptionField({ value, name, onSave }: {
  value: string;
  name: string;
  onSave?: (description: string) => Promise<void>;
}) {
  const [failed, setFailed] = useState(false);
  if (!onSave) return <ActionDescription value={value} />;

  return (
    <div>
      <ParagraphField
        value={value}
        ariaLabel={`Description for ${name}`}
        placeholder="Add action details"
        preserveWhitespace
        className={`${descriptionClassName} block min-h-7 w-full resize-none rounded border border-transparent bg-transparent px-1 py-1 outline-none field-sizing-content hover:border-border-map focus:border-border-selected`}
        onText={async (change) => {
          setFailed(false);
          try {
            await onSave(change.action === "delete" ? "" : change.text);
          } catch {
            setFailed(true);
          }
        }}
      />
      {failed ? <p role="alert" className="template-label-small text-red-700">Could not save action description.</p> : null}
    </div>
  );
}
