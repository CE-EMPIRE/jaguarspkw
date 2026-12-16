import { lazy, Suspense, type ComponentProps } from "react";
import type { JaguarDataTable as JaguarDataTableImpl } from "@/components/ui/jaguar-data-table";
import type { FinanceControlModal as FinanceControlModalImpl } from "@/components/ui/finance-control-modal";

/**
 * On-demand wrappers for heavy staff modules (Vercel React best practice:
 * `bundle-dynamic-imports`). The real implementations are only downloaded
 * the first time the component is rendered — i.e. when staff actually opens
 * the finance modal or switches to the table view — so they no longer weigh
 * down the first paint of `/staff` on mobile.
 */

export type { FinanceControlTab } from "@/components/ui/finance-control-modal";

const FinanceControlModalLazy = lazy(() =>
  import("@/components/ui/finance-control-modal").then((m) => ({ default: m.FinanceControlModal })),
);

export function FinanceControlModal(props: ComponentProps<typeof FinanceControlModalImpl>) {
  return (
    <Suspense fallback={null}>
      <FinanceControlModalLazy {...props} />
    </Suspense>
  );
}

const JaguarDataTableLazy = lazy(() =>
  import("@/components/ui/jaguar-data-table").then((m) => ({ default: m.JaguarDataTable })),
) as unknown as typeof JaguarDataTableImpl;

function TableSkeleton() {
  return (
    <div
      aria-busy="true"
      className="h-40 w-full animate-pulse rounded-2xl border border-[var(--fy-border)] bg-[var(--fy-card)]"
    />
  );
}

export function JaguarDataTable<TData>(props: ComponentProps<typeof JaguarDataTableImpl<TData>>) {
  return (
    <Suspense fallback={<TableSkeleton />}>
      <JaguarDataTableLazy<TData> {...props} />
    </Suspense>
  );
}
