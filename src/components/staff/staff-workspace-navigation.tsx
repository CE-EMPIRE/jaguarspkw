import { staffAtmosphere, STAFF_AMBIENT_FX } from "../../lib/staff-atmosphere";
import { useId, useRef, useState } from "react";
import { Check } from "lucide-react";
import { ArrowRight, Search, X } from "../ui/staff-svg-controls";
import {
  groupStaffWorkspaces,
  STAFF_WORKSPACE_SECTIONS,
  findStaffWorkspace,
  STAFF_WORKSPACES,
} from "../../lib/staff-workspaces";
import type { LegacyOwnerView } from "../../lib/staff-views";
import { getViewDomain } from "../../lib/domain-colors";

export interface StaffWorkspaceNavigationProps {
  activeView: LegacyOwnerView;
  onSelect: (view: LegacyOwnerView) => void;
  onPrefetch?: (view: LegacyOwnerView) => void;
  activeOrders?: number;
  lowStockCount?: number;
  variant?: "cards" | "rail";
}

export function StaffWorkspaceNavigation({
  activeView,
  onSelect,
  onPrefetch,
  activeOrders = 0,
  lowStockCount = 0,
  variant = "cards",
}: StaffWorkspaceNavigationProps) {
  const [query, setQuery] = useState("");
  const id = useId();
  const groups = groupStaffWorkspaces(query);
  const itemCount = groups.reduce((sum, group) => sum + group.items.length, 0);
  const searchRef = useRef<HTMLInputElement>(null);
  const clearSearch = () => {
    setQuery("");
    searchRef.current?.focus();
  };
  const isRail = variant === "rail";

  return (
    <section className={`sw-directory sw-directory--${variant}`} aria-label="เมนูงานหลังบ้าน">
      {!isRail && (
        <div className="sw-directory-heading">
          <div>
            <p className="sw-eyebrow">พื้นที่ทำงานร้าน</p>
            <h2>เลือกงานได้ไว เห็นภาพรวมชัด</h2>
            <p>แบ่งพื้นที่ตามงานจริง · ทุกเมนูเปิดตรง ไม่มีหมวดซ้อน</p>
          </div>
          <span className="sw-count">
            {STAFF_WORKSPACE_SECTIONS.length} กลุ่ม · {STAFF_WORKSPACES.length} งาน
          </span>
        </div>
      )}
      {isRail && (
        <p className="sw-rail-caption">
          พื้นที่ทำงาน <span>{STAFF_WORKSPACES.length}</span>
        </p>
      )}
      <div className="sw-search">
        <Search size={17} aria-hidden="true" />
        <input
          ref={searchRef}
          name="workspace-search"
          autoComplete="off"
          id={`${id}-search`}
          type="search"
          aria-label="ค้นหาเมนูงาน"
          aria-controls={`${id}-items`}
          placeholder="ค้นหาเมนู เช่น ตู้เซฟ, ราคา…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button type="button" onClick={clearSearch} aria-label="ล้างคำค้นเมนู">
            <X size={16} />
          </button>
        )}
      </div>
      <nav
        id={`${id}-items`}
        className="sw-menu-sections"
        aria-label={isRail ? "เมนูตรงทุกงาน" : "เลือกพื้นที่ทำงาน"}
      >
        {groups.map((group) => (
          <section
            key={group.id}
            className="sw-task-section"
            aria-labelledby={`${id}-${group.id}-heading`}
          >
            <div className="sw-task-section-head">
              <h3 id={`${id}-${group.id}-heading`}>{group.label}</h3>
              {!isRail && <p>{group.description}</p>}
            </div>
            <div className="sw-menu-grid">
              {group.items.map((item, index) => {
                const active = item.view === activeView;
                const badge =
                  item.view === "orders" ? activeOrders : item.view === "stock" ? lowStockCount : 0;
                const badgeText = item.view === "stock" ? "สินค้าใกล้หมด" : "ออเดอร์ค้าง";
                return (
                  <a
                    key={item.view}
                    href={`/staff?view=${item.view}`}
                    id={`${id}-view-${item.view}`}
                    data-staff-view={item.view}
                    aria-label={item.label}
                    className={`sw-menu-card ${active ? "is-current" : ""}`}
                    data-tone={item.tone}
                    data-domain={getViewDomain(item.view)}
                    aria-current={active ? "page" : undefined}
                    aria-describedby={`${id}-${item.view}-description`}
                    onClick={(event) => {
                      if (
                        event.button !== 0 ||
                        event.metaKey ||
                        event.ctrlKey ||
                        event.shiftKey ||
                        event.altKey
                      )
                        return;
                      event.preventDefault();
                      onSelect(item.view);
                    }}
                    onPointerEnter={() => onPrefetch?.(item.view)}
                    onFocus={() => onPrefetch?.(item.view)}
                  >
                    <span className="sw-card-top">
                      <span className="sw-menu-icon">
                        <img
                          src={item.icon}
                          alt=""
                          width={40}
                          height={40}
                          decoding="async"
                          loading="lazy"
                        />
                      </span>
                      {!isRail && (
                        <span className="sw-card-index">{String(index + 1).padStart(2, "0")}</span>
                      )}
                      {badge > 0 && (
                        <span className="sw-menu-badge" aria-label={`${badgeText} ${badge} รายการ`}>
                          {badge}
                        </span>
                      )}
                    </span>
                    <span className="sw-menu-copy">
                      <span className="sw-menu-title">{item.label}</span>
                      <span className="sw-menu-description" id={`${id}-${item.view}-description`}>
                        {item.description}
                      </span>
                    </span>
                    {!isRail && (
                      <span className="sw-card-action">
                        {active ? "กำลังเปิดหน้านี้" : item.action}
                        {active ? (
                          <Check size={15} aria-hidden="true" />
                        ) : (
                          <ArrowRight size={15} aria-hidden="true" />
                        )}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          </section>
        ))}
      </nav>
      <p className="sw-search-status" role="status" aria-live="polite" aria-atomic="true">
        {query ? `พบ ${itemCount} งาน จาก ${STAFF_WORKSPACES.length} งาน` : ""}
      </p>
      {itemCount === 0 && (
        <p className="sw-empty">
          ไม่พบเมนู “{query}”{" "}
          <button type="button" onClick={clearSearch}>
            แสดงทุกเมนู
          </button>
        </p>
      )}
    </section>
  );
}

export function StaffWorkspaceHeading({
  activeView,
  onHome,
}: {
  activeView: LegacyOwnerView;
  onHome: () => void;
}) {
  const workspace = findStaffWorkspace(activeView);
  const atmosphere = staffAtmosphere(activeView);
  return (
    <header
      className="sw-workspace-heading sw-atmosphere"
      data-tone={workspace.tone}
      data-domain={getViewDomain(activeView)}
    >
      <div key={atmosphere.key} className="sw-atmosphere-art" aria-hidden="true">
        <picture>
          <source media="(max-width: 767px)" srcSet={atmosphere.mobile} />
          <img src={atmosphere.desktop} alt="" width={1440} height={320} decoding="async" />
        </picture>
        <img className="sw-atmosphere-silk" src={STAFF_AMBIENT_FX.silk} alt="" width={1280} height={720} decoding="async" />
        <img className="sw-atmosphere-shimmer" src={STAFF_AMBIENT_FX.shimmer} alt="" width={512} height={512} decoding="async" />
      </div>
      <div>
        <p className="sw-eyebrow">
          JAGUAR SPK <span aria-hidden="true">/</span>{" "}
          {activeView === "dash" ? "ศูนย์งานร้าน" : "พื้นที่ทำงาน"}
        </p>
        <h1>{activeView === "dash" ? "พร้อมสำหรับวันทำงานที่ดี" : workspace.label}</h1>
        <p>{activeView === "dash" ? "ทุกงานแยกชัด ทุกยอดเชื่อมถึงกัน" : workspace.description}</p>
      </div>
      {activeView === "dash" ? (
        <span className="sw-edition">
          เปิด <strong>24</strong>
        </span>
      ) : (
        <button type="button" className="sw-home-link" onClick={onHome}>
          ดูทุกเมนู <ArrowRight size={16} aria-hidden="true" />
        </button>
      )}
    </header>
  );
}
