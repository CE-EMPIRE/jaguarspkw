/**
 * Centralized Cyber-Chill & Daylight Paper asset registry (`public/assets/`).
 * Maps every storefront, 20+ Age Gate, `/track`, VIP 10+1, and `/staff` backoffice
 * icon, background, banner, and UI chrome frame to verified `/assets/...` static paths.
 */
export const BRAND_ASSETS = {
  ops_modern: {
    pos_tablet: "/assets/icons/ops_modern/ic-pos-tablet.png",
    orders_list: "/assets/icons/ops_modern/ic-orders-list.png",
    shift_safe: "/assets/icons/ops_modern/ic-shift-safe.png",
    expense_out: "/assets/icons/ops_modern/ic-expense-out.png",
    herbal_boiler: "/assets/icons/ops_modern/ic-herbal-boiler.png",
    stock_crate: "/assets/icons/ops_modern/ic-stock-crate.png",
    vip_card: "/assets/icons/ops_modern/ic-vip-card.png",
    scan_qr: "/assets/icons/ops_modern/ic-scan-qr.png",
  },
  products_modern: {
    kratom_red_1l: "/assets/icons/products_modern/ic-kratom-red-1l.png",
    kratom_silver_1l: "/assets/icons/products_modern/ic-kratom-silver-1l.png",
    kratom_gold_1l: "/assets/icons/products_modern/ic-kratom-gold-1l.png",
    pro_green_yellow: "/assets/icons/products_modern/ic-pro-green-yellow.png",
    cannabis_jar: "/assets/icons/products_modern/ic-cannabis-jar.png",
    gram_scale: "/assets/icons/products_modern/ic-gram-scale.png",
    cigarettes: "/assets/icons/products_modern/ic-cigarettes.png",
    combo_150: "/assets/icons/products_modern/ic-combo-150.png",
    // Backwards-compatible aliases
    bottle_1l: "/assets/icons/extra_ops/ic-bottle-yield.png",
    formula_red: "/assets/icons/products_modern/ic-kratom-red-1l.png",
    formula_silver: "/assets/icons/products_modern/ic-kratom-silver-1l.png",
    formula_kai: "/assets/icons/products_modern/ic-kratom-gold-1l.png",
    flower_jar: "/assets/icons/products_modern/ic-cannabis-jar.png",
    unit_combo_set: "/assets/icons/products_modern/ic-combo-150.png",
    unit_pack: "/assets/icons/products_modern/ic-cigarettes.png",
  },
  extra_ops: {
    overview: "/assets/icons/extra_ops/ic-overview.png",
    settings: "/assets/icons/extra_ops/ic-settings.png",
    search: "/assets/icons/extra_ops/ic-search.png",
    total_revenue: "/assets/icons/extra_ops/ic-total-revenue.png",
    total_expenses: "/assets/icons/extra_ops/ic-total-expenses.png",
    cash_in_hand: "/assets/icons/extra_ops/ic-cash-in-hand.png",
    pending_capital: "/assets/icons/extra_ops/ic-pending-capital.png",
    today_daily: "/assets/icons/extra_ops/ic-today-daily.png",
    weekly_7d: "/assets/icons/extra_ops/ic-7days-weekly.png",
    monthly_30d: "/assets/icons/extra_ops/ic-30days-monthly.png",
    export_csv: "/assets/icons/extra_ops/ic-export-csv.png",
    live_status: "/assets/icons/extra_ops/ic-live-status.png",
    wallet: "/assets/icons/extra_ops/ic-wallet.png",
    expense_ice: "/assets/icons/extra_ops/ic-expense-ice.png",
    expense_herbal_leaves: "/assets/icons/extra_ops/ic-expense-herbal-leaves.png",
    expense_mixer_syrup: "/assets/icons/extra_ops/ic-expense-mixer-syrup.png",
    petty_cash: "/assets/icons/extra_ops/ic-petty-cash.png",
    empty_bottles: "/assets/icons/extra_ops/ic-empty-bottles.png",
    temperature: "/assets/icons/extra_ops/ic-temperature.png",
    boil_timer: "/assets/icons/extra_ops/ic-boil-timer.png",
    cost_calculator: "/assets/icons/extra_ops/ic-cost-calculator.png",
    sugar_sweetener: "/assets/icons/extra_ops/ic-sugar-sweetener.png",
    bottle_yield: "/assets/icons/extra_ops/ic-bottle-yield.png",
    gas_burner: "/assets/icons/extra_ops/ic-gas-burner.png",
    staff_shift: "/assets/icons/extra_ops/ic-staff-shift.png",
    restock: "/assets/icons/extra_ops/ic-restock.png",
    waste_damage: "/assets/icons/extra_ops/ic-waste-damage.png",
    stock_audit: "/assets/icons/extra_ops/ic-stock-audit.png",
    telegram_bot: "/assets/icons/extra_ops/ic-telegram-bot.png",
    loyalty_points: "/assets/icons/extra_ops/ic-loyalty-points.png",
    logout_lock: "/assets/icons/extra_ops/ic-logout-lock.png",
  },
  decor_front: {
    hero: "/assets/decor/front_storefront/hero-spk-cyber-chill.jpg",
    badge_24h: "/assets/decor/front_storefront/badge-24h-cyber.png",
    badge_hex: "/assets/decor/front_storefront/badge-hex-deal-frame.png",
    badge_vip: "/assets/decor/front_storefront/badge-vip-cyber-crest.png",
    card_vip_emerald: "/assets/decor/front_storefront/card-vip-emerald-cyber.jpg",
    card_vip_gold: "/assets/decor/front_storefront/card-vip-gold-cyber.jpg",
    ice_splash: "/assets/decor/front_storefront/prop-cyber-ice-splash.png",
    crown_banner: "/assets/decor/front_storefront/prop-frosted-crown-banner.png",
    icicle_corner: "/assets/decor/front_storefront/prop-icicle-corner.png",
    divider: "/assets/decor/back_staff/chrome-cyber-divider.png",
    bracket_left: "/assets/decor/back_staff/chrome-cyber-bracket-left.png",
    bracket_right: "/assets/decor/back_staff/chrome-cyber-bracket-right.png",
  },
  decor_staff: {
    bg_matte_dark: "/assets/decor/back_staff/bg-staff-matte-dark.jpg",
    bg_daylight_paper: "/assets/decor/back_staff/bg-staff-daylight-paper.jpg",
    header_ribbon: "/assets/decor/back_staff/chrome-cyber-crown-ribbon.png",
    divider: "/assets/decor/back_staff/chrome-cyber-divider.png",
    bracket_left: "/assets/decor/back_staff/chrome-cyber-bracket-left.png",
    bracket_right: "/assets/decor/back_staff/chrome-cyber-bracket-right.png",
  },
  screens_front: {
    badge_20plus: "/assets/screens/front_track_vip_gate/badge-20plus-cyber.png",
    status_received: "/assets/screens/front_track_vip_gate/status-order-received.png",
    status_packing_ice: "/assets/screens/front_track_vip_gate/status-packing-ice.png",
    status_ready_pickup: "/assets/screens/front_track_vip_gate/status-ready-pickup.png",
    stamp_coin_active: "/assets/screens/front_track_vip_gate/stamp-coin-active.png",
    stamp_slot_empty: "/assets/screens/front_track_vip_gate/stamp-slot-empty.png",
  },
  screens_staff: {
    pin_shield: "/assets/screens/back_pin_ocr_status/staff-pin-shield.png",
    badge_write_on: "/assets/screens/back_pin_ocr_status/badge-write-on.png",
    badge_write_off: "/assets/screens/back_pin_ocr_status/badge-write-off.png",
    badge_ocr_verified: "/assets/screens/back_pin_ocr_status/badge-ocr-verified.png",
    badge_telegram_alert: "/assets/screens/back_pin_ocr_status/badge-telegram-alert.png",
    state_shift_done: "/assets/screens/back_pin_ocr_status/state-shift-done.png",
  },
  vip: {
    vip_gold: "/assets/decor/front_storefront/card-vip-gold-cyber.jpg",
    vip_emerald: "/assets/decor/front_storefront/card-vip-emerald-cyber.jpg",
    badge_vip: "/assets/decor/front_storefront/badge-vip-cyber-crest.png",
    banner_10plus1: "/assets/banners/banner-vip-10plus1-cyber.jpg",
  },
  backgrounds: {
    front_menu_mobile: "/assets/backgrounds/bg-front-menu-mobile.jpg",
    front_agegate_mobile: "/assets/backgrounds/bg-front-agegate-track-mobile.jpg",
    staff_mobile_dark: "/assets/backgrounds/bg-staff-mobile-dark.webp",
    staff_desktop_dark: "/assets/backgrounds/bg-staff-desktop-dark.webp",
    staff_mobile_light: "/assets/backgrounds/bg-staff-mobile-light.webp",
    staff_desktop_light: "/assets/backgrounds/bg-staff-desktop-light.webp",
    staff_matte_dark: "/assets/decor/back_staff/bg-staff-matte-dark.jpg",
    staff_daylight_paper: "/assets/decor/back_staff/bg-staff-daylight-paper.jpg",
  },
  banners: {
    combo_150: "/assets/banners/banner-combo-150-cyber.jpg",
    vip_10plus1: "/assets/banners/banner-vip-10plus1-cyber.jpg",
  },
  layouts_3d: {
    sales: "/assets/layouts/layout-sales-3d.webp",
    finance: "/assets/layouts/layout-finance-3d.webp",
    ops: "/assets/layouts/layout-ops-3d.webp",
    production: "/assets/layouts/layout-boil-3d.webp",
    people: "/assets/layouts/layout-vip-3d.webp",
    system: "/assets/layouts/layout-ops-3d.webp",
    front: "/assets/layouts/layout-front-3d.webp",
  },
  ui_chrome: {
    btn_primary: "/assets/ui/buttons/btn-primary-cyber.webp",
    btn_gold: "/assets/ui/buttons/btn-gold-cyber.webp",
    btn_danger: "/assets/ui/buttons/btn-danger-cyber.webp",
    tag_price: "/assets/ui/buttons/tag-price-cyber.webp",
    ribbon_top1: "/assets/ui/buttons/ribbon-top1-gold.webp",
    progress_neon_bar: "/assets/ui/buttons/ui-progress-neon-bar.webp",
  },
  /**
   * 4×2 Quick Grid ("เมนู" Sheet + Overview Quick Grid) covering all 8 remaining modules
   */
  menu_quick_grid_8: [
    {
      id: "expense",
      label: "รายจ่าย",
      hint: "ลงบิลค่าของ & เบิกเงิน",
      icon: "/assets/icons/ops_modern/ic-expense-out.png",
      targetView: "ledger" as const,
      accent: "#FF3B5C",
    },
    {
      id: "boil",
      label: "ต้ม/สูตร",
      hint: "อุณหภูมิ เวลา & ต้นทุนขวด",
      icon: "/assets/icons/ops_modern/ic-herbal-boiler.png",
      targetView: "boil" as const,
      accent: "#FF9F1C",
    },
    {
      id: "stock",
      label: "สต๊อก/นับของ",
      hint: "เติมของ นับจริง & ตัดเสีย",
      icon: "/assets/icons/ops_modern/ic-stock-crate.png",
      targetView: "stock" as const,
      accent: "#00D4FF",
    },
    {
      id: "vip",
      label: "สมาชิก VIP",
      hint: "ปั๊มแต้ม 10+1 & เช็กบัตร",
      icon: "/assets/icons/ops_modern/ic-vip-card.png",
      targetView: "stamp" as const,
      accent: "#FFC400",
    },
    {
      id: "scan_qr",
      label: "สแกน QR / สลิป",
      hint: "AI OCR ตรวจสลิปอัตโนมัติ",
      icon: "/assets/icons/ops_modern/ic-scan-qr.png",
      targetView: "ledger" as const,
      action: "ocr_slip" as const,
      accent: "#00E676",
    },
    {
      id: "telegram",
      label: "แจ้งเตือน Telegram",
      hint: "สถานะบอท & ส่งสรุปกะ",
      icon: "/assets/icons/extra_ops/ic-telegram-bot.png",
      badgeIcon: "/assets/screens/back_pin_ocr_status/badge-telegram-alert.png",
      targetView: "bot" as const,
      accent: "#00D4FF",
    },
    {
      id: "export_csv",
      label: "ส่งออก CSV",
      hint: "ดาวน์โหลดบัญชี & สต๊อก",
      icon: "/assets/icons/extra_ops/ic-export-csv.png",
      targetView: "ledger" as const,
      action: "export_csv" as const,
      accent: "#00E676",
    },
    {
      id: "settings",
      label: "ตั้งค่า & ล็อก",
      hint: "ตั้งค่าระบบ Log & ล็อกกะ",
      icon: "/assets/icons/extra_ops/ic-settings.png",
      subIcon: "/assets/icons/extra_ops/ic-logout-lock.png",
      targetView: "settings" as const,
      accent: "#B266FF",
    },
  ],
  operations_grid_8: [
    {
      id: "pos",
      label: "POS ขาย",
      hint: "คิดเงิน ตัดสต๊อกไว",
      icon: "/assets/icons/ops_modern/ic-pos-tablet.png",
      targetView: "pos" as const,
      tone: "emerald" as const,
    },
    {
      id: "orders",
      label: "ออเดอร์",
      hint: "คิวสด & อัปเดตรับของ",
      icon: "/assets/icons/ops_modern/ic-orders-list.png",
      targetView: "orders" as const,
      tone: "cyan" as const,
    },
    {
      id: "expense",
      label: "รายจ่าย",
      hint: "ค่าของ & พนักงานเบิก",
      icon: "/assets/icons/ops_modern/ic-expense-out.png",
      targetView: "ledger" as const,
      tone: "rose" as const,
    },
    {
      id: "boil",
      label: "ต้ม/สูตร",
      hint: "อุณหภูมิ & ต้นทุนขวด",
      icon: "/assets/icons/ops_modern/ic-herbal-boiler.png",
      targetView: "boil" as const,
      tone: "gold" as const,
    },
    {
      id: "stock",
      label: "สต๊อก/นับของ",
      hint: "18 SKU เติม & นับจริง",
      icon: "/assets/icons/ops_modern/ic-stock-crate.png",
      targetView: "stock" as const,
      tone: "cyan" as const,
    },
    {
      id: "vip",
      label: "สมาชิก VIP",
      hint: "สะสมแต้ม 10 แถม 1",
      icon: "/assets/icons/ops_modern/ic-vip-card.png",
      targetView: "stamp" as const,
      tone: "gold" as const,
    },
    {
      id: "scan_qr",
      label: "สแกน QR / สลิป",
      hint: "ตรวจสลิป AI OCR",
      icon: "/assets/icons/ops_modern/ic-scan-qr.png",
      targetView: "ledger" as const,
      tone: "emerald" as const,
    },
    {
      id: "shift",
      label: "ปิดกะ/เงิน",
      hint: "นับเก๊ะ & ตัดเข้าเซฟ",
      icon: "/assets/icons/ops_modern/ic-shift-safe.png",
      targetView: "shift" as const,
      tone: "gold" as const,
    },
  ],
  staff_icons: {
    income_qr: "/assets/icons/ops_modern/ic-scan-qr.png",
    income_delivery: "/assets/icons/extra_ops/ic-live-status.png",
    expense_alt: "/assets/icons/extra_ops/ic-total-expenses.png",
    herbal_leaves: "/assets/icons/extra_ops/ic-expense-herbal-leaves.png",
    gas_burner: "/assets/icons/extra_ops/ic-gas-burner.png",
    shift_close: "/assets/icons/extra_ops/ic-staff-shift.png",
    scan_qr: "/assets/icons/ops_modern/ic-scan-qr.png",
    settings: "/assets/icons/extra_ops/ic-settings.png",
    monthly_30d: "/assets/icons/extra_ops/ic-30days-monthly.png",
    time_count: "/assets/icons/extra_ops/ic-today-daily.png",
  },
  /**
   * Dedicated 1-to-1 true-to-product POS Mini-Icons (`160×160` crisp WebP, ~6 KB each).
   * Every single store SKU and POS combo has its own unmistakable visual silhouette.
   */
  pos_mini: {
    kratom_red_1l: "/assets/icons/pos_mini/kratom-red-1l.webp",
    kratom_silver_1l: "/assets/icons/pos_mini/kratom-silver-1l.webp",
    kratom_kai_1l: "/assets/icons/pos_mini/kratom-kai-1l.webp",
    palm_fresh: "/assets/icons/pos_mini/palm-fresh.webp",
    pro_cap_gy: "/assets/icons/pos_mini/pro-cap-gy.webp",
    pro_fatech: "/assets/icons/pos_mini/pro-fatech.webp",
    pro_set_150: "/assets/icons/pos_mini/pro-set-150.webp",
    pro_set_200: "/assets/icons/pos_mini/pro-set-200.webp",
    flower_king_1g: "/assets/icons/pos_mini/flower-king-1g.webp",
    flower_superboof_3g: "/assets/icons/pos_mini/flower-superboof-3g.webp",
    flower_superboof_1g: "/assets/icons/pos_mini/flower-superboof-1g.webp",
    flower_mochi_1g: "/assets/icons/pos_mini/flower-mochi-1g.webp",
    flower_miami_1g: "/assets/icons/pos_mini/flower-miami-1g.webp",
    flower_trim_1g: "/assets/icons/pos_mini/flower-trim-1g.webp",
    smoke_vess_red: "/assets/icons/pos_mini/smoke-vess-red.webp",
    smoke_vess_green: "/assets/icons/pos_mini/smoke-vess-green.webp",
    smoke_krongthip: "/assets/icons/pos_mini/smoke-krongthip.webp",
    smoke_texas_blue: "/assets/icons/pos_mini/smoke-texas-blue.webp",
    combo_150: "/assets/icons/pos_mini/combo-150.webp",
    combo_trio_3x1l: "/assets/icons/pos_mini/combo-trio-3x1l.webp",
    combo_duo_120: "/assets/icons/pos_mini/combo-duo-120.webp",
    cat_bottle: "/assets/icons/pos_mini/cat-bottle.webp",
    cat_promo_gy: "/assets/icons/pos_mini/cat-promo-gy.webp",
    cat_smoke: "/assets/icons/pos_mini/cat-smoke.webp",
  },
  /**
   * Frameless transparent product icon kit (21 pcs) traced from real @jaguar_spk
   * product photos — 9 hero icons (256/128) + 12 mini icons (96/48), trimmed & WebP.
   */
  real_icons: {
    formula_red_1l: "/assets/icons/real/formula-red-1l-128.webp",
    formula_silver_1l: "/assets/icons/real/formula-silver-1l-128.webp",
    formula_strong_1l: "/assets/icons/real/formula-strong-1l-128.webp",
    kratom_leaf: "/assets/icons/real/kratom-red-vein-leaf-128.webp",
    craft_bud: "/assets/icons/real/craft-bud-purple-128.webp",
    jar_3g: "/assets/icons/real/jar-3g-gold-128.webp",
    combo_150: "/assets/icons/real/combo-150-set-128.webp",
    brew_pot: "/assets/icons/real/brew-pot-jg01-128.webp",
    ice_palm: "/assets/icons/real/ice-palm-nectar-128.webp",
    hero: {
      formula_red_1l: "/assets/icons/real/formula-red-1l-256.webp",
      formula_silver_1l: "/assets/icons/real/formula-silver-1l-256.webp",
      formula_strong_1l: "/assets/icons/real/formula-strong-1l-256.webp",
      kratom_leaf: "/assets/icons/real/kratom-red-vein-leaf-256.webp",
      craft_bud: "/assets/icons/real/craft-bud-purple-256.webp",
      jar_3g: "/assets/icons/real/jar-3g-gold-256.webp",
      combo_150: "/assets/icons/real/combo-150-set-256.webp",
      brew_pot: "/assets/icons/real/brew-pot-jg01-256.webp",
      ice_palm: "/assets/icons/real/ice-palm-nectar-256.webp",
    },
    mini: {
      bottle_red: "/assets/icons/real/mini-bottle-red-96.webp",
      bottle_amber: "/assets/icons/real/mini-bottle-amber-96.webp",
      kratom_leaf: "/assets/icons/real/mini-kratom-leaf-96.webp",
      brew_pot: "/assets/icons/real/mini-brew-pot-96.webp",
      craft_bud: "/assets/icons/real/mini-craft-bud-96.webp",
      jar_3g: "/assets/icons/real/mini-jar-3g-96.webp",
      digital_scale: "/assets/icons/real/mini-digital-scale-96.webp",
      cigarette_pack: "/assets/icons/real/mini-cigarette-pack-96.webp",
      ice_cube: "/assets/icons/real/mini-ice-cube-96.webp",
      scooter_24h: "/assets/icons/real/mini-scooter-24h-96.webp",
      vip_crown: "/assets/icons/real/mini-vip-crown-96.webp",
      qr_scan_phone: "/assets/icons/real/mini-qr-scan-phone-96.webp",
    },
  },
  /**
   * 3D Master Icon System (owner reference sheet "51 PURE 3D RGBA").
   * Frameless transparent renders extracted 1-to-1 from the owner's high-res
   * reference renders; `-256.webp` for UI, `-512.png` hi-dpi masters.
   */
  master_3d: {
    pos_terminal: "/assets/icons/master3d/pos-terminal-emerald-256.webp",
    vip_card: "/assets/icons/master3d/vip-card-crown-glass-256.webp",
    scan_gun: "/assets/icons/master3d/scanner-gun-qr-slip-256.webp",
    bottle_amber_reserve: "/assets/icons/master3d/bottle-amber-reserve-256.webp",
    safe_dial: "/assets/icons/master3d/safe-dial-24k-gold-256.webp",
    telegram_plane: "/assets/icons/master3d/telegram-plane-neon-256.webp",
    stock_cube: "/assets/icons/master3d/stock-cube-emerald-g-256.webp",
    coins_stack: "/assets/icons/master3d/coins-stack-24k-gold-256.webp",
    padlock_shift: "/assets/icons/master3d/padlock-shift-24k-go-256.webp",
    bottle_red_1l: "/assets/icons/master3d/bottle-red-clear-1l-256.webp",
    bottle_amber_1l: "/assets/icons/master3d/bottle-amber-clear-1-256.webp",
    herb_leaf: "/assets/icons/master3d/herb-leaf-dewy-256.webp",
    brew_pot: "/assets/icons/master3d/pot-jg01-emerald-gol-256.webp",
    craft_bud: "/assets/icons/master3d/craft-flower-top-256.webp",
    jar_3g: "/assets/icons/master3d/jar-3g-gold-lid-256.webp",
    gram_scale: "/assets/icons/master3d/digital-gram-scale-256.webp",
    kanok_pack: "/assets/icons/master3d/pack-red-gold-kanok-256.webp",
    ice_cube: "/assets/icons/master3d/crystal-ice-cube-256.webp",
    delivery_scooter: "/assets/icons/master3d/scooter-emerald-box-256.webp",
    crown_royal: "/assets/icons/master3d/crown-royal-jewels-256.webp",
    qr_phone: "/assets/icons/master3d/phone-qr-neon-scan-256.webp",
  },
} as const;

/**
 * Maps every one of the 18 store SKUs and 3 POS combos to its exact 1-to-1
 * true-to-product mini-icon. Frameless real-product icons (`real_icons`) are
 * used wherever the kit has an exact match; strain/brand-specific items keep
 * their distinct `/assets/icons/pos_mini/*.webp` art so they stay tellable apart.
 */
export function getPosMiniIcon(id: string, cat?: string): string {
  switch (id) {
    case "red":
      return BRAND_ASSETS.real_icons.formula_red_1l;
    case "silver":
      return BRAND_ASSETS.real_icons.formula_silver_1l;
    case "kai":
      return BRAND_ASSETS.real_icons.formula_strong_1l;
    case "cap-gy":
      return BRAND_ASSETS.pos_mini.pro_cap_gy;
    case "fatech-syrup":
      return BRAND_ASSETS.pos_mini.pro_fatech;
    case "set-150-cap2fa1":
      return BRAND_ASSETS.pos_mini.pro_set_150;
    case "set-200-cap3fa1":
      return BRAND_ASSETS.pos_mini.pro_set_200;
    case "king":
      return BRAND_ASSETS.pos_mini.flower_king_1g;
    case "superboof":
      return BRAND_ASSETS.real_icons.jar_3g;
    case "superboof1":
      return BRAND_ASSETS.pos_mini.flower_superboof_1g;
    case "mochi":
      return BRAND_ASSETS.pos_mini.flower_mochi_1g;
    case "miami":
      return BRAND_ASSETS.pos_mini.flower_miami_1g;
    case "trim":
      return BRAND_ASSETS.pos_mini.flower_trim_1g;
    case "vess-red":
      return BRAND_ASSETS.pos_mini.smoke_vess_red;
    case "vess-green":
      return BRAND_ASSETS.pos_mini.smoke_vess_green;
    case "kruengthip":
      return BRAND_ASSETS.real_icons.mini.cigarette_pack;
    case "texas-blue":
      return BRAND_ASSETS.pos_mini.smoke_texas_blue;
    case "palm-fresh":
      return BRAND_ASSETS.real_icons.ice_palm;
    case "combo-150":
      return BRAND_ASSETS.real_icons.combo_150;
    case "pos-trio-mix":
      return BRAND_ASSETS.pos_mini.combo_trio_3x1l;
    case "combo-120":
      return BRAND_ASSETS.pos_mini.combo_duo_120;
    default:
      if (cat === "bottle") return BRAND_ASSETS.real_icons.mini.bottle_amber;
      if (cat === "promo_gy") return BRAND_ASSETS.pos_mini.cat_promo_gy;
      if (cat === "flower") return BRAND_ASSETS.real_icons.craft_bud;
      if (cat === "smoke") return BRAND_ASSETS.pos_mini.cat_smoke;
      if (cat === "addon") return BRAND_ASSETS.real_icons.ice_palm;
      return BRAND_ASSETS.real_icons.combo_150;
  }
}

export function getModernProductIcon(id: string, cat?: string): string {
  return getPosMiniIcon(id, cat);
}

/**
 * Frameless 3D icon set (24 transparent PNGs, 512px), in `public/assets/icons/jaguar_3d_v2/`.
 * Not wired into any screen yet: swapping them in replaces the current icons, so it waits for a yes.
 */
export const JAGUAR_3D_V2 = {
  pos: "/assets/icons/jaguar_3d_v2/ic-pos-emerald.png",
  cash: "/assets/icons/jaguar_3d_v2/ic-cash-emerald.png",
  basket: "/assets/icons/jaguar_3d_v2/ic-basket-emerald.png",
  qr_scan: "/assets/icons/jaguar_3d_v2/ic-qr-scan-sky.png",
  history: "/assets/icons/jaguar_3d_v2/ic-history-sky.png",
  telegram: "/assets/icons/jaguar_3d_v2/ic-telegram-sky.png",
  scooter: "/assets/icons/jaguar_3d_v2/ic-scooter-sky.png",
  bottle_red_cap: "/assets/icons/jaguar_3d_v2/ic-bottle-red-cap-amber.png",
  bottle_silver_cap: "/assets/icons/jaguar_3d_v2/ic-bottle-silver-cap-amber.png",
  bottle_green_cap: "/assets/icons/jaguar_3d_v2/ic-bottle-green-cap-amber.png",
  palm_juice: "/assets/icons/jaguar_3d_v2/ic-palm-juice-amber.png",
  bottle_set: "/assets/icons/jaguar_3d_v2/ic-bottle-set-amber.png",
  vip_card: "/assets/icons/jaguar_3d_v2/ic-vip-card-gold.png",
  safe: "/assets/icons/jaguar_3d_v2/ic-safe-gold.png",
  cash_drawer: "/assets/icons/jaguar_3d_v2/ic-cash-drawer-gold.png",
  crown: "/assets/icons/jaguar_3d_v2/ic-crown-gold.png",
  expense_bill: "/assets/icons/jaguar_3d_v2/ic-expense-bill-red.png",
  stock_alert: "/assets/icons/jaguar_3d_v2/ic-stock-alert-red.png",
  age_20: "/assets/icons/jaguar_3d_v2/ic-age-20-red.png",
  stock: "/assets/icons/jaguar_3d_v2/ic-stock-purple.png",
  brew_pot: "/assets/icons/jaguar_3d_v2/ic-brew-pot-purple.png",
  grading: "/assets/icons/jaguar_3d_v2/ic-grading-purple.png",
  shift_lock: "/assets/icons/jaguar_3d_v2/ic-shift-lock-titanium.png",
  settings: "/assets/icons/jaguar_3d_v2/ic-settings-titanium.png",
} as const;
