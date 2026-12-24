import type { SVGProps } from "react";

/** Eva Icons outline paths, Copyright (c) 2018 Akveo, MIT.
 * https://github.com/akveo/eva-icons at 70d2471ff88ab1385d3310b93a406243377b53d5.
 * Adaptation: original visible paths, React wrapper, currentColor fill.
 * License: /licenses/eva-icons-MIT.txt. No global SVG styles or duplicate IDs.
 */
type ControlProps = SVGProps<SVGSVGElement> & { size?: number };
function Control({ size = 18, children, ...props }: ControlProps) {
  return <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
    width={size} height={size} fill="currentColor" stroke="none"
    aria-hidden="true" focusable="false" {...props}>{children}</svg>;
}

export function Search(props: ControlProps) {
  return <Control {...props}><path d="M20.71,19.29l-3.4-3.39A7.92,7.92,0,0,0,19,11a8,8,0,1,0-8,8,7.92,7.92,0,0,0,4.9-1.69l3.39,3.4a1,1,0,0,0,1.42,0A1,1,0,0,0,20.71,19.29ZM5,11a6,6,0,1,1,6,6A6,6,0,0,1,5,11Z" /></Control>;
}

export function X(props: ControlProps) {
  return <Control {...props}><path d="M13.41,12l4.3-4.29a1,1,0,1,0-1.42-1.42L12,10.59,7.71,6.29A1,1,0,0,0,6.29,7.71L10.59,12l-4.3,4.29a1,1,0,0,0,0,1.42,1,1,0,0,0,1.42,0L12,13.41l4.29,4.3a1,1,0,0,0,1.42,0,1,1,0,0,0,0-1.42Z" /></Control>;
}

export function ArrowRight(props: ControlProps) {
  return <Control {...props}><path d="M5,13H16.86l-3.63,4.36a1,1,0,0,0,1.54,1.28l5-6a1.19,1.19,0,0,0,.09-.15c0-.05.05-.08.07-.13A1,1,0,0,0,20,12h0a1,1,0,0,0-.07-.36c0-.05-.05-.08-.07-.13a1.19,1.19,0,0,0-.09-.15l-5-6A1,1,0,0,0,14,5a1,1,0,0,0-.64.23,1,1,0,0,0-.13,1.41L16.86,11H5a1,1,0,0,0,0,2Z" /></Control>;
}

export function ChevronDown(props: ControlProps) {
  return <Control {...props}><path d="M12,15.5a1,1,0,0,1-.71-.29l-4-4A1,1,0,1,1,8.71,9.79L12,13.1l3.3-3.18a1,1,0,1,1,1.38,1.44l-4,3.86A1,1,0,0,1,12,15.5Z" /></Control>;
}

export function ChevronUp(props: ControlProps) {
  return <Control {...props}><path d="M16,14.5a1,1,0,0,1-.71-.29L12,10.9l-3.3,3.18a1,1,0,0,1-1.41,0,1,1,0,0,1,0-1.42l4-3.86a1,1,0,0,1,1.4,0l4,4a1,1,0,0,1,0,1.42A1,1,0,0,1,16,14.5Z" /></Control>;
}
