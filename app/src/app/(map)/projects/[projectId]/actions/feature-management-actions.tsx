import type { ProjectAction } from "@/app/lib/actions/actions";
import { ActionDescription } from "./action-description";

export function FeatureManagementActions({ actions, onOpenAction, onHoverAction }: {
  actions: ProjectAction[];
  onOpenAction?: (id: number) => void;
  onHoverAction?: (id: number | null) => void;
}) {
  return (
    <section aria-label="Feature management actions" className="space-y-1">
      <h4 className="template-body-small-emphasized text-text-primary">Management Actions</h4>
      {actions.length ? (
        <ul className="space-y-2">
          {actions.map((action) => (
            <li
              key={action.id}
              onMouseEnter={onHoverAction ? () => onHoverAction(action.id) : undefined}
              onMouseLeave={onHoverAction ? () => onHoverAction(null) : undefined}
            >
              {onOpenAction ? (
                <button
                  type="button"
                  onClick={() => onOpenAction(action.id)}
                  onFocus={() => onHoverAction?.(action.id)}
                  onBlur={() => onHoverAction?.(null)}
                  className="template-body-small-emphasized cursor-pointer text-left break-words text-text-primary hover:underline"
                >{action.name}</button>
              ) : <p className="template-body-small-emphasized break-words text-text-primary">{action.name}</p>}
              <ActionDescription value={action.description} />
            </li>
          ))}
        </ul>
      ) : <p className="template-body-small text-text-secondary">No linked actions.</p>}
    </section>
  );
}
