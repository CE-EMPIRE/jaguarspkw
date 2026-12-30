import type { ReactNode } from "react";
import { BadgeIcon, BrandLogo } from "@/components/ui/badge-icon";

/** Shell for owner pages that live outside the main back office. */
export function StaffSubpage({ title, lead, children }: { title: string; lead: string; children?: ReactNode }) {
  return (
    <main className="ssp" data-backoffice="true">
      <header className="ssp-top">
        <a href="/staff" className="ssp-btn">
          <BadgeIcon name="ui-back" size="sm" />
          กลับหลังบ้าน
        </a>
        <BrandLogo height={40} />
      </header>
      <h1>{title}</h1>
      <p className="ssp-lead">{lead}</p>
      {children}
    </main>
  );
}

export function StaffSubpageNotice({ error, ok }: { error: string | null; ok: string | null }) {
  return (
    <>
      {error && (
        <p role="alert" className="ssp-notice" data-tone="coral">
          {error}
        </p>
      )}
      {ok && (
        <p role="status" className="ssp-notice" data-tone="green">
          {ok}
        </p>
      )}
    </>
  );
}
