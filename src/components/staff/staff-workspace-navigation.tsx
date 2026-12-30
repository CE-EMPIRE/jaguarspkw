import { staffAtmosphere, STAFF_AMBIENT_FX } from "../../lib/staff-atmosphere";
import { useId, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronDown } from "lucide-react";
import { AmbientScene } from "../living/ambient-scene";
import { ChipPlate } from "../living/chip-plate";
import { ArrowRight, Search, X } from "../ui/staff-svg-controls";
import {
  canonicalStaffWorkspaceView,
  groupStaffWorkspaces,
  STAFF_WORKSPACE_SECTIONS,
  findStaffWorkspace,
  STAFF_WORKSPACES,
} from "../../lib/staff-workspaces";
import type { LegacyOwnerView } from "../../lib/staff-views";
import { getViewDomain } from "../../lib/domain-colors";
import { nextStaffStep, type StaffNextStep } from "../../lib/staff-next-step";

/** Preloaded by the /staff route, so it is available when a card icon fails. */
const MENU_ICON_FALLBACK = "/assets/icons/extra_ops/ic-overview.png";

export interface StaffWorkspaceNavigationProps {
  activeView: LegacyOwnerView;
  onSelect: (view: LegacyOwnerView) => void;
  onPrefetch?: (view: LegacyOwnerView) => void;
  activeOrders?: number;
  lowStockCount?: number;
  variant?: "cards" | "rail";
  /** Owner sessions only: adds the staff-accounts card to the people section. */
  canManageAccounts?: boolean;
}

/** A page of its own rather than a workspace view, so it is not in STAFF_WORKSPACES. */
const ACCOUNTS_CARD = {
  href: "/staff-accounts",
  label: "พนักงานและสิทธิ์",
  summary: "บัญชี PIN และสิทธิ์",
  description: "เพิ่มบัญชีพนักงาน ตั้ง PIN และเปิด–ปิดสิทธิ์เข้าใช้",
  action: "จัดการบัญชีพนักงาน",
  icon: "/brand/ui/ic-user.webp",
};

const MENU_TABS = [
  { id: "all", short: "ทั้งหมด", icon: "/assets/icons/chips/basket.webp" },
  ...STAFF_WORKSPACE_SECTIONS,
];

/** Task groups for this search, with the people section kept when only the accounts card matches. */
function menuGroups(query: string, canManageAccounts: boolean) {
  const groups = groupStaffWorkspaces(query).map((group) => ({ ...group, showAccounts: false }));
  const key = query.trim().toLocaleLowerCase("th-TH");
  const text = `${ACCOUNTS_CARD.label} ${ACCOUNTS_CARD.description} ${ACCOUNTS_CARD.action}`;
  if (!canManageAccounts || !text.toLocaleLowerCase("th-TH").includes(key)) return groups;
  return STAFF_WORKSPACE_SECTIONS.flatMap((section) => {
    const group = groups.find((item) => item.id === section.id);
    if (section.id !== "people") return group ? [group] : [];
    return [{ ...section, items: group?.items ?? [], showAccounts: true }];
  });
}

/** Inside of a card. In the menu sheet the icon stands on a lit stage; the sidebar shows it small. */
function CardFace({
  icon,
  label,
  text,
  textId,
  badge = 0,
  badgeText = "",
  current = false,
  next = false,
  isRail,
}: {
  icon: string;
  label: string;
  text: string;
  textId: string;
  badge?: number;
  badgeText?: string;
  current?: boolean;
  next?: boolean;
  isRail: boolean;
}) {
  return (
    <>
      <span className="sw-card-top">
        <span className="sw-menu-icon">
          {!isRail && <i className="sw-beam" aria-hidden="true" />}
          <img
            src={icon}
            alt=""
            width={72}
            height={72}
            decoding="async"
            // The mobile sheet shows these at once; iOS can leave lazy
            // images blank inside a scrolling overlay.
            loading={isRail ? "lazy" : "eager"}
            onError={(event) => {
              const img = event.currentTarget;
              if (img.dataset.fallback) return;
              img.dataset.fallback = "true";
              img.src = MENU_ICON_FALLBACK;
            }}
          />
        </span>
        {badge > 0 && (
          <span className="sw-menu-badge" aria-label={`${badgeText} ${badge} รายการ`}>
            {badge}
          </span>
        )}
        {!isRail && (
          <span className="sw-card-go">
            {current ? <Check size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
          </span>
        )}
      </span>
      <span className="sw-menu-copy">
        <span className="sw-menu-title">
          {label}
          {next && <small className="sw-next-tag">ต่อไป</small>}
        </span>
        <span className="sw-menu-description" id={textId}>
          {text}
        </span>
      </span>
    </>
  );
}

export function StaffWorkspaceNavigation({
  activeView,
  onSelect,
  onPrefetch,
  activeOrders = 0,
  lowStockCount = 0,
  variant = "cards",
  canManageAccounts = false,
}: StaffWorkspaceNavigationProps) {
  const [query, setQuery] = useState("");
  const [sectionId, setSectionId] = useState<string>("all");
  const current = canonicalStaffWorkspaceView(activeView);
  const next = nextStaffStep(activeView, { activeOrders, lowStockCount });
  // Sidebar groups opened or closed by hand; forgotten when the work moves on
  const [byHand, setByHand] = useState<{ view: string; open: Record<string, boolean> }>({
    view: current,
    open: {},
  });
  const id = useId();
  // A search always looks through every section
  const shown = query ? "all" : sectionId;
  const groups = menuGroups(query, canManageAccounts).filter(
    (group) => shown === "all" || group.id === shown,
  );
  const scene =
    STAFF_WORKSPACE_SECTIONS.find((section) => section.id === shown)?.scene ??
    findStaffWorkspace(activeView).scene;
  const tabsRef = useRef<HTMLDivElement>(null);
  const itemCount = groups.reduce(
    (sum, group) => sum + group.items.length + (group.showAccounts ? 1 : 0),
    0,
  );
  const totalCount = STAFF_WORKSPACES.length + (canManageAccounts ? 1 : 0);
  const searchRef = useRef<HTMLInputElement>(null);
  const clearSearch = () => {
    setQuery("");
    searchRef.current?.focus();
  };
  const isRail = variant === "rail";
  const handOpen = byHand.view === current ? byHand.open : {};
  /** The sidebar gives full rows to the groups in use; the rest shrink to a row of icons. */
  const isOpen = (group: (typeof groups)[number]) =>
    !isRail ||
    Boolean(query) ||
    (handOpen[group.id] ??
      group.items.some((item) => item.view === current || item.view === next.view));

  return (
    <section
      className={`sw-directory sw-directory--${variant}`}
      aria-label="เมนูงานหลังบ้าน"
      data-scene={isRail ? undefined : scene}
    >
      {!isRail && <AmbientScene scene={scene} />}
      {!isRail && (
        <div className="sw-directory-heading">
          <div>
            <p className="sw-eyebrow">พื้นที่ทำงานร้าน</p>
            <h2>เลือกงานได้ไว เห็นภาพรวมชัด</h2>
            <p>แบ่งพื้นที่ตามงานจริง · ทุกเมนูเปิดตรง ไม่มีหมวดซ้อน</p>
          </div>
          <span className="sw-count">
            {STAFF_WORKSPACE_SECTIONS.length} กลุ่ม · {totalCount} งาน
          </span>
        </div>
      )}
      {isRail && (
        <p className="sw-rail-caption">
          พื้นที่ทำงาน <span>{totalCount}</span>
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
      {!isRail && (
        <div ref={tabsRef} className="sw-tabs" role="tablist" aria-label="เลือกหมวดงาน">
          {MENU_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={shown === tab.id}
              aria-controls={`${id}-items`}
              onClick={(event) => {
                setQuery("");
                setSectionId(tab.id);
                event.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
              }}
            >
              <img src={tab.icon} alt="" width={30} height={30} decoding="async" />
              {tab.short}
            </button>
          ))}
          <ChipPlate railRef={tabsRef} activeId={shown} />
        </div>
      )}
      <nav
        // A new section replays the cards' entrance; typing in the search box does not
        key={shown}
        id={`${id}-items`}
        className="sw-menu-sections"
        aria-label={isRail ? "เมนูตรงทุกงาน" : "เลือกพื้นที่ทำงาน"}
      >
        {groups.map((group) => (
          <section
            key={group.id}
            className="sw-task-section"
            data-open={isOpen(group)}
            aria-labelledby={`${id}-${group.id}-heading`}
          >
            <div className="sw-task-section-head">
              <h3 id={`${id}-${group.id}-heading`}>
                {isRail ? (
                  <button
                    type="button"
                    className="sw-group-toggle"
                    aria-expanded={isOpen(group)}
                    onClick={() =>
                      setByHand({ view: current, open: { ...handOpen, [group.id]: !isOpen(group) } })
                    }
                  >
                    {group.label}
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                ) : (
                  group.label
                )}
              </h3>
              {!isRail && <p>{group.description}</p>}
            </div>
            <div className="sw-menu-grid">
              {group.items.map((item, index) => {
                const active = item.view === current;
                const isNext = item.view === next.view;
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
                    title={isRail ? item.label : undefined}
                    data-next={isNext ? "true" : undefined}
                    className={`sw-menu-card ${active ? "is-current" : ""}`}
                    data-tone={item.tone}
                    data-domain={getViewDomain(item.view)}
                    data-scene={item.scene}
                    style={{ "--i": index } as CSSProperties}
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
                    <CardFace
                      icon={item.icon}
                      label={item.label}
                      text={isRail ? item.description : item.summary}
                      textId={`${id}-${item.view}-description`}
                      badge={badge}
                      badgeText={badgeText}
                      current={active}
                      next={isNext}
                      isRail={isRail}
                    />
                  </a>
                );
              })}
              {group.showAccounts && (
                <a
                  href={ACCOUNTS_CARD.href}
                  id={`${id}-staff-accounts`}
                  aria-label={ACCOUNTS_CARD.label}
                  aria-describedby={`${id}-staff-accounts-description`}
                  className="sw-menu-card"
                  data-tone="mint"
                  data-domain="people"
                  data-scene="money"
                  style={{ "--i": group.items.length } as CSSProperties}
                >
                  <CardFace
                    icon={ACCOUNTS_CARD.icon}
                    label={ACCOUNTS_CARD.label}
                    text={isRail ? ACCOUNTS_CARD.description : ACCOUNTS_CARD.summary}
                    textId={`${id}-staff-accounts-description`}
                    isRail={isRail}
                  />
                </a>
              )}
            </div>
          </section>
        ))}
      </nav>
      <p className="sw-search-status" role="status" aria-live="polite" aria-atomic="true">
        {query ? `พบ ${itemCount} งาน จาก ${totalCount} งาน` : ""}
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

const FREQUENT_VIEWS: readonly LegacyOwnerView[] = ["pos", "orders", "stock", "shift"];

export function StaffWorkspaceHeading({
  activeView,
  nextStep,
  onHome,
  onSelect,
}: {
  activeView: LegacyOwnerView;
  nextStep: StaffNextStep;
  onHome: () => void;
  onSelect?: (view: LegacyOwnerView) => void;
}) {
  const workspace = findStaffWorkspace(activeView);
  const atmosphere = staffAtmosphere(activeView);
  return (
    <header
      className="sw-workspace-heading sw-atmosphere"
      data-tone={workspace.tone}
      data-domain={getViewDomain(activeView)}
      data-home={activeView === "dash" ? "dash" : undefined}
      data-view={activeView}
      data-scene={workspace.scene}
    >
      <div key={atmosphere.key} className="sw-atmosphere-art" aria-hidden="true">
        <picture>
          <source media="(max-width: 767px)" srcSet={atmosphere.mobile} />
          <img src={atmosphere.desktop} alt="" width={1440} height={320} decoding="async" />
        </picture>
        <img className="sw-atmosphere-silk hidden md:block" src={STAFF_AMBIENT_FX.silk} alt="" width={1280} height={720} decoding="async" loading="lazy" />
        <img className="sw-atmosphere-shimmer hidden md:block" src={STAFF_AMBIENT_FX.shimmer} alt="" width={512} height={512} decoding="async" loading="lazy" />
      </div>
      {activeView !== "dash" && (
        <span key={workspace.view} className="sw-heading-stage" aria-hidden="true">
          <i className="sw-beam" />
          <img src={workspace.icon} alt="" width={64} height={64} decoding="async" />
        </span>
      )}
      <div className="sw-heading-copy">
        <p className="sw-eyebrow">
          JAGUAR SPK <span aria-hidden="true">/</span>{" "}
          {activeView === "dash" ? "ภาพรวมร้าน" : "พื้นที่ทำงาน"}
        </p>
        <h1>{activeView === "dash" ? "งานที่ใช้บ่อย" : workspace.label}</h1>
        {activeView === "dash" ? (
          <div className="sw-quick">
            {FREQUENT_VIEWS.map((view, index) => {
              const item = findStaffWorkspace(view);
              return (
                <button
                  key={view}
                  type="button"
                  onClick={() => onSelect?.(view)}
                  data-next={view === nextStep.view ? "true" : undefined}
                  data-scene={item.scene}
                  style={{ "--i": index } as CSSProperties}
                >
                  <i className="sw-beam" aria-hidden="true" />
                  <img src={item.icon} alt="" width={48} height={48} decoding="async" />
                  {view === nextStep.view ? (
                    <span>
                      <small>ต่อไป</small>
                      {item.label}
                    </span>
                  ) : (
                    item.label
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <p>{workspace.description}</p>
        )}
      </div>
      {activeView !== "dash" && (
        <div className="sw-heading-go">
          {nextStep.view !== "dash" && (
            <button
              type="button"
              id="staff-next-step"
              className="sw-next-link"
              onClick={() => onSelect?.(nextStep.view)}
            >
              <span>
                <small>{nextStep.reason}</small>
                ต่อไป {nextStep.label}
              </span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          )}
          <button type="button" className="sw-home-link" onClick={onHome}>
            กลับภาพรวม
          </button>
        </div>
      )}
    </header>
  );
}
