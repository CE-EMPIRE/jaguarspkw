import type { SVGProps } from "react";

/** UI icon geometry by thesvg / GLINR Studios, CC BY 4.0.
 * https://thesvg.org · https://creativecommons.org/licenses/by/4.0/
 * Source: glincker/thesvg b309e042808e2ae08c4203f275361956e975316c.
 * Adaptation: React wrapper and configurable size; geometry unchanged.
 * Full license: /licenses/thesvg-ui-icons-license.md
 */
type ControlProps = SVGProps<SVGSVGElement> & { size?: number };

function Control({ size = 18, children, ...props }: ControlProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
      width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      {children}
    </svg>
  );
}

export function Search(props: ControlProps) {
  return <Control {...props}><circle cx="10.5" cy="10.5" r="6.5" /><line x1="15.5" y1="15.5" x2="21" y2="21" /></Control>;
}

export function X(props: ControlProps) {
  return <Control {...props}><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></Control>;
}

export function ArrowRight(props: ControlProps) {
  return <Control {...props}><line x1="4" y1="12" x2="20" y2="12" /><polyline points="14 6 20 12 14 18" /></Control>;
}

export function ChevronDown(props: ControlProps) {
  return <Control {...props}><polyline points="6 9 12 15 18 9" /></Control>;
}

export function ChevronUp(props: ControlProps) {
  return <Control {...props}><polyline points="6 15 12 9 18 15" /></Control>;
}

