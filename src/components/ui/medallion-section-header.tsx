import type { ReactNode } from "react";

interface MedallionSectionHeaderProps {
  /** What the bar is for. Read aloud, and used by the menu sheet's jump list. */
  title: string;
  /** Live fact worth seeing before acting, such as a count or a period. */
  note?: ReactNode;
  actions?: ReactNode;
  className?: string;
  id?: string;
}

/**
 * Page action bar. StaffWorkspaceHeading already names the page, so this
 * holds only what that heading lacks: one live fact and the page's buttons.
 */
export function MedallionSectionHeader({ title, note, actions, className = "", id }: MedallionSectionHeaderProps) {
  if (!note && !actions) return null;
  return (
    <div
      id={id}
      role="group"
      aria-label={title}
      data-smart-section={title.split(" (")[0].slice(0, 18)}
      className={`sf-actionbar ${className}`.trim()}
    >
      {note && <p className="sf-actionbar-note">{note}</p>}
      {actions}
    </div>
  );
}

export default MedallionSectionHeader;
