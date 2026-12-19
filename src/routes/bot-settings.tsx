import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  BellOff,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Link2,
  Loader2,
  Megaphone,
  MessageSquare,
  Pin,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Webhook,
  Zap,
} from "lucide-react";
import { formatDateTime, formatNumber, relativeTime } from "@/components/admin/admin-ui";
import { MedallionSectionHeader } from "@/components/ui/medallion-section-header";
import { CyberLiveRadarGif } from "@/components/ui/cyber-motion-badges";
import {
  staffBotSaveAiConfig,
  staffBotSimulate,
  staffBotStatus,
  staffMessengerSaveConfig,
  staffMessengerTestGroup,
  staffTelegramConnectConfig,
  staffTelegramDeleteWebhook,
  staffTelegramQuickBroadcast,
  staffTelegramSaveNotifyMatrix,
  staffTelegramSetWebhook,
  staffTelegramTest,
  staffTelegramToggleChat,
  type BotStatus,
} from "@/lib/admin-api";
import { BRAND_ASSETS } from "@/lib/brand-assets";
import { playSfx, unlockSfx } from "@/lib/sfx";
import {
  invalidateStaffGroups,
  STAFF_GC_MS,
  STAFF_QUERY_KEYS,
  STAFF_STALE_MS,
  staffQueryClient,
} from "@/lib/staff-query";
import type { OwnerView } from "@/lib/staff-views";
import {
  buildTelegramDeepLink,
  DEFAULT_TELEGRAM_NOTIFY_MATRIX,
  TELEGRAM_NOTIFY_SWITCHES,
  type TelegramBroadcastKind,
  type TelegramNotifyMatrix,
} from "@/lib/telegram-config";
import { announceVoice } from "@/lib/voice";

export const Route = createFileRoute("/bot-settings")({
  head: () => ({
    meta: [
      { title: "ศูนย์บัญชาการ Telegram Cyber-Chill · JAGUAR SPK" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BotSettingsRedirect,
});

function BotSettingsRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: "/staff", search: { view: "bot" }, replace: true });
  }, [navigate]);
  return null;
}

const COMMANDS = [
  { cmd: "น้ำ1 · แดง2 โอน · คิง1", desc: "ปิดบิลขายด่วน + ตัดสต๊อก + การ์ดใบเสร็จ Cyber-Chill v3" },
  { cmd: "ค่าน้ำแข็ง 100 พักทุน", desc: "ลงรายจ่ายทันที พร้อมตัดกระเป๋าเงินที่ระบุ" },
  { cmd: "ค่าของ 500 สด 200 พักทุน 300", desc: "จ่ายผสม 2 กระเป๋าเงินอัตโนมัติตามยอดจริง" },
  { cmd: "เบิก บอย 300 · เติมเก๊ะ 500", desc: "บันทึกพนักงานเบิก หรือเติมเงินทอนหน้าเก๊ะ" },
  { cmd: "/shift · สถานะเก๊ะตอนนี้", desc: "เช็กเงินสดที่ต้องมีในเก๊ะ + เงินพักทุนสดๆ ในแชท" },
  { cmd: "/vip · /vip ชื่อลูกค้า", desc: "เช็กแต้มบัตรสมาชิก VIP 10+1 น้ำสมุนไพร & กัญชาทันที" },
  { cmd: "ส่งรูปสลิป / รูปแบงก์เงินสด", desc: "AI Vision อ่านยอดสลิปไทย & จับคู่สินค้าตรงยอด 1 แตะ" },
  { cmd: "/live · /today · /stock · /vault", desc: "ปักหมุดบอร์ดสด LIVE · การ์ดยอดขาย · สต๊อก · ตู้เซฟ" },
] as const;

const SIM_SAMPLES = [
  "วันนี้ขายได้เท่าไหร่",
  "ยอดโอนวันนี้",
  "น้ำแดงเหลือกี่ขวด",
  "เก๊ะเหลือเท่าไหร่",
  "ค่าน้ำแข็ง 100 พักทุน",
  "เทียบเมื่อวาน",
] as const;

const MEGAPHONE_PRESETS = [
  "รบกวนเช็กสต๊อกน้ำสมุนไพร 1L ในตู้แช่และเติมให้เต็มก่อนรอบค่ำครับ",
  "น้ำแข็งใกล้หมด รบกวนสั่งเพิ่มและลงบิลรายจ่ายในระบบด้วยครับ",
  "เตรียมนับเงินสดหน้าเก๊ะและตรวจสลิปโอนก่อนปิดกะครับ",
] as const;

type CollapseSectionKey =
  | "broadcast"
  | "pairing"
  | "switches"
  | "feed"
  | "brain"
  | "connect";

type SimChatTurn = {
  id: string;
  userText: string;
  intent: string;
  botText: string;
  at: string;
};

export interface BotSettingsWorkspaceProps {
  token: string;
  isOwner: boolean;
  theme?: "dark" | "light";
  staffName?: string;
  onNavigateView?: (v: OwnerView) => void;
}

export function BotSettingsWorkspace({
  token,
  isOwner,
  theme = "dark",
  staffName,
  onNavigateView,
}: BotSettingsWorkspaceProps) {
  const navigate = useNavigate();
  const isDark = theme !== "light";

  // ── 0ms Fast DB Status Query + Background Live Telegram API Probe ──
  const fastQuery = useQuery({
    queryKey: STAFF_QUERY_KEYS.botStatus(false),
    queryFn: () => staffBotStatus({ data: { token, probe: false } }),
    enabled: Boolean(token),
    staleTime: STAFF_STALE_MS,
    gcTime: STAFF_GC_MS,
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  });

  const probeQuery = useQuery({
    queryKey: STAFF_QUERY_KEYS.botStatus(true),
    queryFn: () => staffBotStatus({ data: { token, probe: true } }),
    enabled: Boolean(token && (fastQuery.data?.configured ?? true)),
    staleTime: 45_000,
    gcTime: STAFF_GC_MS,
    placeholderData: keepPreviousData,
  });

  const status: BotStatus | null = useMemo(() => {
    const base = fastQuery.data ?? probeQuery.data ?? null;
    if (!base) return null;
    const probed = probeQuery.data;
    return {
      ...base,
      bot: probed?.bot ?? base.bot,
      webhook: probed?.webhook ?? base.webhook,
    };
  }, [fastQuery.data, probeQuery.data]);

  // Optimistic local state for 0ms switches
  const [optimisticMatrix, setOptimisticMatrix] = useState<TelegramNotifyMatrix | null>(null);
  const activeMatrix = optimisticMatrix ?? status?.notifyMatrix ?? DEFAULT_TELEGRAM_NOTIFY_MATRIX;

  useEffect(() => {
    if (status?.notifyMatrix) {
      setOptimisticMatrix(null);
    }
  }, [status?.notifyMatrix]);

  // Universal Collapsible Sections
  const [collapsed, setCollapsed] = useState<Record<CollapseSectionKey, boolean>>({
    broadcast: false,
    pairing: false,
    switches: false,
    feed: false,
    brain: false,
    connect: false,
  });

  const allCollapsed = useMemo(
    () => Object.values(collapsed).every(Boolean),
    [collapsed],
  );

  const toggleSection = (k: CollapseSectionKey) => {
    unlockSfx();
    playSfx("tap");
    setCollapsed((prev) => ({ ...prev, [k]: !prev[k] }));
  };

  const toggleAllSections = () => {
    unlockSfx();
    playSfx("tap");
    const next = !allCollapsed;
    setCollapsed({
      broadcast: next,
      pairing: next,
      switches: next,
      feed: next,
      brain: next,
      connect: next,
    });
  };

  // Form & Interactive States
  const [notice, setNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [botTokenInput, setBotTokenInput] = useState("");
  const [webhookSecretInput, setWebhookSecretInput] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [announceText, setAnnounceText] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  // Messenger & AI states
  const [fbPageToken, setFbPageToken] = useState("");
  const [fbVerifyToken, setFbVerifyToken] = useState("jaguarspk-fb-verify");
  const [fbAppSecret, setFbAppSecret] = useState("");
  const [fbGroupThreadId, setFbGroupThreadId] = useState("");
  const [fbGroupWebhookUrl, setFbGroupWebhookUrl] = useState("");
  const [fbGroupBroadcast, setFbGroupBroadcast] = useState(true);
  const [showMessengerDrawer, setShowMessengerDrawer] = useState(false);

  const [aiApiKey, setAiApiKey] = useState("");
  const [aiModel, setAiModel] = useState("");
  const [simText, setSimText] = useState("วันนี้ขายได้เท่าไหร่");
  const [simHistory, setSimHistory] = useState<SimChatTurn[]>([]);

  // Auto-fill webhook URL from probed status or current HTTPS origin
  useEffect(() => {
    if (status?.webhook?.url) {
      setWebhookUrl((prev) => prev || status.webhook?.url || "");
    } else if (typeof window !== "undefined" && window.location.protocol === "https:") {
      setWebhookUrl((prev) => prev || `${window.location.origin}/api/telegram`);
    }
  }, [status?.webhook?.url]);

  useEffect(() => {
    if (!status) return;
    setFbVerifyToken((prev) => prev || status.messenger?.verifyToken || "jaguarspk-fb-verify");
    setFbGroupThreadId(status.messenger?.groupThreadId ?? "");
    setFbGroupWebhookUrl(status.messenger?.groupWebhookUrl ?? "");
    setFbGroupBroadcast(status.messenger?.groupAutoBroadcast ?? true);
    setAiModel((prev) => prev || status.ai?.model || "");
  }, [status]);

  const deepLink = useMemo(
    () => buildTelegramDeepLink(status?.bot?.username, "connect"),
    [status?.bot?.username],
  );

  // Generate crisp QR code for staff pairing link
  useEffect(() => {
    let alive = true;
    const target = deepLink || "https://t.me/BotFather";
    void import("qrcode")
      .then((mod) =>
        mod.default.toDataURL(target, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: "M",
          color: {
            dark: "#050816",
            light: "#FFFFFF",
          },
        }),
      )
      .then((url) => {
        if (alive) setQrDataUrl(url);
      })
      .catch(() => {
        if (alive) setQrDataUrl(null);
      });
    return () => {
      alive = false;
    };
  }, [deepLink]);

  const refreshAll = useCallback(async () => {
    await invalidateStaffGroups(["bot"]);
    await Promise.all([fastQuery.refetch(), probeQuery.refetch()]);
  }, [fastQuery, probeQuery]);

  const copyText = async (key: string, text: string, toastMsg: string) => {
    unlockSfx();
    playSfx("tap");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setNotice({ ok: true, msg: toastMsg });
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      setNotice({ ok: false, msg: "คัดลอกไม่สำเร็จ กรุณาคัดลอกข้อความด้วยตนเอง" });
    }
  };

  const runAction = async (
    key: string,
    fn: () => Promise<string>,
    opts?: { sfx?: "save" | "remove"; voice?: boolean },
  ) => {
    unlockSfx();
    setBusy(key);
    setNotice(null);
    try {
      const msg = await fn();
      playSfx(opts?.sfx ?? "save");
      if (opts?.voice) announceVoice("record_saved");
      setNotice({ ok: true, msg });
    } catch (e) {
      playSfx("error");
      setNotice({ ok: false, msg: e instanceof Error ? e.message : "ดำเนินการไม่สำเร็จ" });
    } finally {
      setBusy(null);
    }
  };

  // ── 1-Tap Auto-Connect Token + Webhook + Thai Menu Commands ──
  const handleOneTapConnect = (autoWebhook: boolean) =>
    runAction(
      autoWebhook ? "connect-auto" : "connect-token",
      async () => {
        const defaultUrl =
          webhookUrl.trim() ||
          (typeof window !== "undefined" && window.location.protocol === "https:"
            ? `${window.location.origin}/api/telegram`
            : "");
        const res = await staffTelegramConnectConfig({
          data: {
            token,
            botToken: botTokenInput.trim() || undefined,
            webhookSecret: webhookSecretInput.trim() || undefined,
            webhookUrl: defaultUrl || undefined,
            autoWebhook,
          },
        });
        setBotTokenInput("");
        setWebhookSecretInput("");
        if (defaultUrl) setWebhookUrl(defaultUrl);
        await refreshAll();
        return res.description;
      },
      { voice: true },
    );

  const handleClearDbToken = () =>
    runAction(
      "clear-db-token",
      async () => {
        const res = await staffTelegramConnectConfig({
          data: { token, clearToken: true },
        });
        await refreshAll();
        return res.description;
      },
      { sfx: "remove" },
    );

  // ── 0ms Optimistic Toggle for 7-Switch Sync Matrix ──
  const handleToggleNotifySwitch = async (key: keyof TelegramNotifyMatrix) => {
    unlockSfx();
    playSfx("tap");
    const nextMatrix: TelegramNotifyMatrix = {
      ...activeMatrix,
      [key]: !activeMatrix[key],
    };
    setOptimisticMatrix(nextMatrix);

    // Update React Query cache immediately for 0ms persistence across Keep-Alive switches
    staffQueryClient.setQueryData<BotStatus | undefined>(
      STAFF_QUERY_KEYS.botStatus(false),
      (old) => (old ? { ...old, notifyMatrix: nextMatrix } : old),
    );

    try {
      const res = await staffTelegramSaveNotifyMatrix({
        data: { token, matrix: nextMatrix },
      });
      setOptimisticMatrix(res.matrix);
      setNotice({
        ok: true,
        msg: `${nextMatrix[key] ? "เปิด" : "ปิด"}ซิงก์ "${TELEGRAM_NOTIFY_SWITCHES.find((s) => s.key === key)?.label}" แล้ว`,
      });
      void invalidateStaffGroups(["bot"]);
    } catch (e) {
      setOptimisticMatrix(null);
      playSfx("error");
      setNotice({ ok: false, msg: e instanceof Error ? e.message : "บันทึกสวิตช์ไม่สำเร็จ" });
    }
  };

  // ── 1-Tap Quick Broadcast Hub ──
  const handleQuickBroadcast = (kind: TelegramBroadcastKind, customMsg?: string) =>
    runAction(
      `bc-${kind}`,
      async () => {
        const res = await staffTelegramQuickBroadcast({
          data: {
            token,
            kind,
            customMessage: customMsg ?? announceText,
            staffLabel: staffName || (isOwner ? "เจ้าของร้าน" : "พนักงานหน้าร้าน"),
          },
        });
        if (kind === "custom_announce") setAnnounceText("");
        await refreshAll();
        return res.label;
      },
      { voice: true },
    );

  const handleSendTest = () =>
    runAction(
      "test",
      async () => {
        const r = await staffTelegramTest({ data: { token } });
        return `ส่งข้อความทดสอบ Cyber-Chill v3.0 เข้า ${r.sent}/${r.total} แชทเรียบร้อย`;
      },
      { voice: true },
    );

  const handleSaveWebhookOnly = () =>
    runAction(
      "webhook",
      async () => {
        const r = await staffTelegramSetWebhook({ data: { token, url: webhookUrl.trim() } });
        await refreshAll();
        return r.description;
      },
      { voice: true },
    );

  const handleDeleteWebhook = () =>
    runAction(
      "delete-wh",
      async () => {
        await staffTelegramDeleteWebhook({ data: { token } });
        setWebhookUrl("");
        await refreshAll();
        return "ยกเลิกการผูก Webhook เรียบร้อย";
      },
      { sfx: "remove" },
    );

  const handleToggleChat = (chatId: string, notify: boolean) =>
    runAction(`chat-${chatId}`, async () => {
      await staffTelegramToggleChat({ data: { token, chatId, notify } });
      await refreshAll();
      return notify ? "เปิดรับแจ้งเตือนแชทนี้แล้ว" : "พักการแจ้งเตือนแชทนี้แล้ว";
    });

  // ── Interactive Telegram Chat Bubble Simulator ──
  const runSimulate = async (msgOverride?: string) => {
    const q = (msgOverride ?? simText).trim();
    if (!q || !token) return;
    unlockSfx();
    playSfx("tap");
    setSimText(q);
    setBusy("sim");
    const t = new Date().toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    });
    try {
      const r = await staffBotSimulate({ data: { token, message: q } });
      setSimHistory((prev) => [
        ...prev.slice(-5),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userText: q,
          intent: r.intent,
          botText: r.text,
          at: t,
        },
      ]);
    } catch (e) {
      setSimHistory((prev) => [
        ...prev.slice(-5),
        {
          id: `${Date.now()}-err`,
          userText: q,
          intent: "ผิดพลาด",
          botText: e instanceof Error ? e.message : "ทดสอบไม่สำเร็จ",
          at: t,
        },
      ]);
    } finally {
      setBusy(null);
    }
  };

  const saveAiConfig = () =>
    runAction(
      "ai",
      async () => {
        await staffBotSaveAiConfig({
          data: { token, apiKey: aiApiKey.trim(), model: aiModel.trim() },
        });
        setAiApiKey("");
        await refreshAll();
        return "บันทึกคีย์ AI Vision / LLM เสริมเรียบร้อย";
      },
      { voice: true },
    );

  const clearAiConfig = () =>
    runAction(
      "ai-clear",
      async () => {
        await staffBotSaveAiConfig({ data: { token, clear: true } });
        setAiApiKey("");
        setAiModel("");
        await refreshAll();
        return "ล้างคีย์ AI ที่บันทึกไว้แล้ว (สมองภาษาไทยในตัวยังทำงาน 100%)";
      },
      { sfx: "remove" },
    );

  const saveFbConfig = () =>
    runAction(
      "fb",
      async () => {
        await staffMessengerSaveConfig({
          data: {
            token,
            pageAccessToken: fbPageToken.trim(),
            verifyToken: fbVerifyToken.trim(),
            appSecret: fbAppSecret.trim(),
            groupThreadId: fbGroupThreadId.trim(),
            groupWebhookUrl: fbGroupWebhookUrl.trim(),
            groupAutoBroadcast: fbGroupBroadcast,
          },
        });
        setFbPageToken("");
        setFbAppSecret("");
        await refreshAll();
        return "บันทึกการเชื่อมต่อ Facebook Messenger & Group เรียบร้อย";
      },
      { voice: true },
    );

  const testFbGroup = () =>
    runAction("fb-test", async () => {
      const r = await staffMessengerTestGroup({ data: { token } });
      if (r.sent === 0) {
        throw new Error("ยังส่งไม่สำเร็จ — กรุณาใส่ Page Token + Group Thread ID หรือ Relay URL ก่อน");
      }
      return `ส่งการ์ด Cyber-Chill เข้ากลุ่มเฟสสำเร็จ (${r.channels.join(", ")})`;
    });

  // Step-guided readiness logic
  const isConfigured = Boolean(status?.configured);
  const hasWebhook = Boolean(status?.webhook?.url);
  const hasLinkedChats = (status?.chats.notifyOn ?? 0) > 0;
  const currentStep: 1 | 2 | 3 = !isConfigured || !hasWebhook ? 1 : !hasLinkedChats ? 2 : 3;

  // Dual-mode surface classes matching /staff Matte Dark & Daylight Paper
  const cardCls = isDark
    ? "border-white/12 bg-[#131C20]/92 text-[#F1F6F4] shadow-[0_12px_28px_-14px_rgba(0,0,0,0.75)]"
    : "border-[#0B1114]/12 bg-white/96 text-[#0B1114] shadow-[0_10px_24px_-14px_rgba(15,23,42,0.12)]";
  const subCls = isDark
    ? "border-white/10 bg-[#0B1114]/80 text-[#E2ECE8]"
    : "border-[#0B1114]/10 bg-[#F6FAF7] text-[#0B1114]";
  const mutedText = isDark ? "text-[#9AB0A8]" : "text-[#4A5E54]";
  const inputCls = `min-h-[40px] w-full min-w-0 rounded-xl border px-3 text-xs font-medium outline-none transition ${
    isDark
      ? "border-white/15 bg-[#0B1114] text-[#F1F6F4] placeholder:text-[#7E968E] focus:border-[#00D4FF]"
      : "border-[#0B1114]/15 bg-white text-[#0B1114] placeholder:text-[#6C8076] focus:border-[#059669]"
  }`;

  const enabledSwitchesCount = useMemo(
    () => TELEGRAM_NOTIFY_SWITCHES.filter((s) => activeMatrix[s.key]).length,
    [activeMatrix],
  );

  return (
    <div className="grid min-w-0 grid-cols-1 gap-3" id="staff-bot-panel">
      {/* ── Top Header with Master Collapse & Live Status ── */}
      <MedallionSectionHeader
        domain="system"
        icon={BRAND_ASSETS.extra_ops.telegram_bot}
        title="ศูนย์บัญชาการ Telegram · ซิงก์สด 2 ทาง"
        subtitle="JAGUAR SPK · ยิงการ์ด Cyber-Chill v3 · AI อ่านสลิป · สั่งขาย/เช็กเก๊ะ/เช็กแต้มในแชท"
        badge={
          status?.bot?.username
            ? `@${status.bot.username}`
            : isConfigured
              ? "เชื่อมต่อโทเคนแล้ว"
              : "รอผูกโทเคน"
        }
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <img
              src="/assets/screens/back_pin_ocr_status/badge-telegram-alert.png"
              alt="Telegram Sync"
              width={86}
              height={22}
              decoding="async"
              className="h-5.5 w-auto select-none object-contain"
            />
            <button
              type="button"
              id="tg-collapse-all-btn"
              onClick={toggleAllSections}
              className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold ${subCls}`}
            >
              {allCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
              <span>{allCollapsed ? "กางทั้งหมด" : "ย่อทั้งหมด"}</span>
            </button>
            <button
              type="button"
              id="tg-refresh-btn"
              onClick={() => {
                unlockSfx();
                playSfx("tap");
                void refreshAll();
              }}
              disabled={fastQuery.isFetching || probeQuery.isFetching}
              className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-extrabold disabled:opacity-50 ${subCls}`}
            >
              <RefreshCw
                size={12}
                className={fastQuery.isFetching || probeQuery.isFetching ? "animate-spin text-[#00D4FF]" : ""}
              />
              <span>ซิงก์</span>
            </button>
          </div>
        }
      />

      {/* ── Step-Guided Live Progress Strip (พนักงาน/เจ้าของรู้ทันทีว่าต้องทำขั้นไหนต่อ) ── */}
      <div
        id="tg-step-guide"
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 ${cardCls}`}
      >
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
          <button
            type="button"
            onClick={() => {
              setCollapsed((p) => ({ ...p, connect: false }));
              document.getElementById("tg-section-connect")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              currentStep === 1
                ? "jg-step-pill-active border-[#A6FF00] bg-[#A6FF00] text-[#050816]"
                : isConfigured
                  ? "border-[#00E676]/45 bg-[#00E676]/15 text-[#00E676]"
                  : `${subCls} ${mutedText}`
            }`}
          >
            {isConfigured && hasWebhook ? <Check size={11} /> : <span>1.</span>}
            <span>ผูกโทเคน &amp; Webhook</span>
          </button>

          <span className={`jg-step-arrow-bob ${mutedText}`}>→</span>

          <button
            type="button"
            onClick={() => {
              setCollapsed((p) => ({ ...p, pairing: false }));
              document.getElementById("tg-section-pairing")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              currentStep === 2
                ? "jg-step-pill-active border-[#00D4FF] bg-[#00D4FF] text-[#050816]"
                : hasLinkedChats
                  ? "border-[#00E676]/45 bg-[#00E676]/15 text-[#00E676]"
                  : `${subCls} ${mutedText}`
            }`}
          >
            {hasLinkedChats ? <Check size={11} /> : <span>2.</span>}
            <span>สแกน QR ผูกแชททีมงาน ({status?.chats.notifyOn ?? 0})</span>
          </button>

          <span className={`jg-step-arrow-bob ${mutedText}`}>→</span>

          <button
            type="button"
            onClick={() => {
              setCollapsed((p) => ({ ...p, broadcast: false }));
              document.getElementById("tg-section-broadcast")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              currentStep === 3
                ? "jg-step-pill-active border-[#00E676] bg-[#00E676] text-[#050816]"
                : `${subCls} ${mutedText}`
            }`}
          >
            <Sparkles size={11} />
            <span>3. ยิงการ์ดด่วน &amp; ซิงก์สด 2 ทาง</span>
          </button>
        </div>

        <CyberLiveRadarGif
          label={currentStep === 3 ? "2-WAY LIVE SYNC" : currentStep === 2 ? "รอผูกแชททีมงาน" : "รอเชื่อม Webhook"}
          accent={currentStep === 3 ? "#00E676" : "#00D4FF"}
        />
      </div>

      {/* ── Feedback Toast Banner ── */}
      {fastQuery.error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-500/45 bg-rose-500/12 px-3 py-2 text-xs font-bold text-rose-400"
        >
          <ShieldAlert size={15} className="shrink-0" />
          <span>{fastQuery.error instanceof Error ? fastQuery.error.message : "โหลดสถานะบอทไม่สำเร็จ"}</span>
        </div>
      )}
      {notice && (
        <div
          role="status"
          className={`jg-pop-in flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
            notice.ok
              ? "border-[#00E676]/50 bg-[#00E676]/14 text-[#00E676]"
              : "border-rose-500/50 bg-rose-500/14 text-rose-400"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.ok ? <CheckCircle2 size={14} className="shrink-0" /> : <ShieldAlert size={14} className="shrink-0" />}
            <span>{notice.msg}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[10px] opacity-75 hover:opacity-100"
          >
            ปิด
          </button>
        </div>
      )}

      {/* ── 4 Compact KPI Pods ── */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className={`rounded-2xl border p-2.5 ${cardCls}`}>
          <div className="flex items-center gap-2">
            <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-[#00D4FF]/40 p-0.5">
              <img
                src={BRAND_ASSETS.extra_ops.telegram_bot}
                alt=""
                width={22}
                height={22}
                decoding="async"
                className="jg-mini-icon-img size-5.5 object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className={`truncate text-[10.5px] font-bold ${mutedText}`}>สถานะบอท</p>
              <p className={`truncate text-sm font-black ${isConfigured ? "text-[#00E676]" : "text-rose-400"}`}>
                {isConfigured ? "ออนไลน์พร้อมใช้" : "รอใส่โทเคน"}
              </p>
            </div>
          </div>
          <p className={`mt-1 truncate font-sans tabular-nums text-[10.5px] ${mutedText}`}>
            {status?.bot?.username
              ? `@${status.bot.username}`
              : status?.tokenPreview
                ? `Token: ${status.tokenPreview}`
                : "ตั้งค่าได้ใน 1 คลิกด้านล่าง"}
          </p>
        </div>

        <div className={`rounded-2xl border p-2.5 ${cardCls}`}>
          <div className="flex items-center gap-2">
            <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-[#00E676]/40 p-0.5">
              <img
                src={BRAND_ASSETS.extra_ops.live_status}
                alt=""
                width={22}
                height={22}
                decoding="async"
                className="jg-mini-icon-img size-5.5 object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className={`truncate text-[10.5px] font-bold ${mutedText}`}>แชททีมงานที่ผูก</p>
              <p className="truncate font-sans tabular-nums text-sm font-black text-[#00D4FF]">
                {formatNumber(status?.chats.notifyOn ?? 0)} / {formatNumber(status?.chats.total ?? 0)} แชท
              </p>
            </div>
          </div>
          <p className={`mt-1 truncate text-[10.5px] ${mutedText}`}>
            สวิตช์ซิงก์เปิดอยู่ {enabledSwitchesCount}/{TELEGRAM_NOTIFY_SWITCHES.length} หมวด
          </p>
        </div>

        <div className={`rounded-2xl border p-2.5 ${cardCls}`}>
          <div className="flex items-center gap-2">
            <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-amber-400/40 p-0.5">
              <Webhook size={16} className={hasWebhook ? "text-[#00E676]" : "text-[#FFC400]"} />
            </span>
            <div className="min-w-0">
              <p className={`truncate text-[10.5px] font-bold ${mutedText}`}>Webhook 2 ทาง</p>
              <p className={`truncate text-sm font-black ${hasWebhook ? "text-[#00E676]" : "text-[#FFC400]"}`}>
                {hasWebhook ? "ผูกสำเร็จ" : probeQuery.isFetching ? "กำลังตรวจ..." : "รอผูก URL"}
              </p>
            </div>
          </div>
          <p className={`mt-1 truncate text-[10.5px] ${mutedText}`}>
            {status?.webhookSecretSet ? "เข้ารหัส Secret ปลอดภัย" : "สร้าง Secret อัตโนมัติได้"}
          </p>
        </div>

        <div className={`rounded-2xl border p-2.5 ${cardCls}`}>
          <div className="flex items-center gap-2">
            <span className="jg-mini-icon-pod grid size-7.5 shrink-0 place-items-center rounded-lg border border-purple-400/40 p-0.5">
              <img
                src={BRAND_ASSETS.ops_modern.scan_qr}
                alt=""
                width={22}
                height={22}
                decoding="async"
                className="jg-mini-icon-img size-5.5 object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className={`truncate text-[10.5px] font-bold ${mutedText}`}>บอร์ด LIVE &amp; สลิป</p>
              <p className="truncate font-sans tabular-nums text-sm font-black text-[#FFC400]">
                {formatNumber(status?.liveBoards.count ?? 0)} บอร์ดสด
              </p>
            </div>
          </div>
          <p className={`mt-1 truncate text-[10.5px] ${mutedText}`}>
            {status?.draftsAwaiting ? `สลิปรอยืนยัน ${status.draftsAwaiting} รายการ` : "คิวสลิปเคลียร์ครบ"}
          </p>
        </div>
      </div>

      {/* =====================================================================
          SECTION 1: 1-TAP QUICK BROADCAST HUB & TEAM MEGAPHONE
         ===================================================================== */}
      <section
        id="tg-section-broadcast"
        data-smart-section="ยิงการ์ดด่วน"
        className={`rounded-2xl border p-3 transition ${cardCls} ${
          currentStep === 3 ? "jg-step-active-glow" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-xl border border-[#A6FF00]/45 p-0.5">
              <img
                src={BRAND_ASSETS.extra_ops.total_revenue}
                alt=""
                width={24}
                height={24}
                decoding="async"
                className="jg-mini-icon-img size-6 object-contain"
              />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-black">
                ศูนย์ยิงการ์ดด่วน Cyber-Chill &amp; ประกาศทีมงาน
              </h2>
              <p className={`truncate text-[11px] ${mutedText}`}>
                แตะปุ่มเดียวเพื่อส่งการ์ดสรุปยอด บอร์ดสด สต๊อก หรือประกาศด่วนเข้ากลุ่ม Telegram ทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection("broadcast")}
            aria-expanded={!collapsed.broadcast}
            className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg border px-2 text-[10.5px] font-bold ${subCls}`}
          >
            {collapsed.broadcast ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
            <span>{collapsed.broadcast ? "กาง" : "ย่อ"}</span>
          </button>
        </div>

        {!collapsed.broadcast && (
          <div className="mt-3 grid gap-2.5">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {(
                [
                  {
                    kind: "today_card" as const,
                    label: "ส่งการ์ดยอดวันนี้",
                    sub: "รายรับ · จ่าย · กำไร",
                    icon: BRAND_ASSETS.extra_ops.total_revenue,
                    border: "border-[#00E676]/45 hover:border-[#00E676]",
                  },
                  {
                    kind: "pin_live" as const,
                    label: "ปักหมุดบอร์ด LIVE",
                    sub: "อัปเดตตัวเลขอัตโนมัติ",
                    icon: BRAND_ASSETS.extra_ops.live_status,
                    border: "border-[#00D4FF]/45 hover:border-[#00D4FF]",
                  },
                  {
                    kind: "stock_card" as const,
                    label: "ส่งการ์ดเช็กสต๊อก",
                    sub: "เช็กสต๊อกทุก SKU & ของใกล้หมด",
                    icon: BRAND_ASSETS.ops_modern.stock_crate,
                    border: "border-amber-400/45 hover:border-amber-400",
                  },
                  {
                    kind: "vault_card" as const,
                    label: "ส่งการ์ดเซฟ/กระเป๋า",
                    sub: "สด · พักทุน · ตู้เซฟ",
                    icon: BRAND_ASSETS.ops_modern.shift_safe,
                    border: "border-[#FFC400]/45 hover:border-[#FFC400]",
                  },
                  {
                    kind: "shift_brief" as const,
                    label: "ส่งสรุปเก๊ะสด",
                    sub: "เช็กยอดก่อนปิดกะ",
                    icon: BRAND_ASSETS.extra_ops.cash_in_hand,
                    border: "border-purple-400/45 hover:border-purple-400",
                  },
                ] as const
              ).map((item) => {
                const isRunning = busy === `bc-${item.kind}`;
                return (
                  <button
                    key={item.kind}
                    type="button"
                    id={`tg-quick-${item.kind}`}
                    disabled={busy !== null || !isConfigured || !hasLinkedChats}
                    onClick={() => void handleQuickBroadcast(item.kind)}
                    className={`jg-action-spring flex items-center gap-2 rounded-xl border p-2 text-left transition disabled:opacity-45 ${subCls} ${item.border}`}
                  >
                    <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-lg border border-white/15 p-0.5">
                      {isRunning ? (
                        <Loader2 size={16} className="animate-spin text-[#A6FF00]" />
                      ) : (
                        <img
                          src={item.icon}
                          alt=""
                          width={22}
                          height={22}
                          decoding="async"
                          className="jg-mini-icon-img size-5.5 object-contain"
                        />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] font-extrabold">{item.label}</p>
                      <p className={`truncate text-[10px] ${mutedText}`}>{item.sub}</p>
                    </div>
                  </button>
                );
              })}

              {/* Ping Test Button */}
              <button
                type="button"
                id="bot-telegram-send-btn"
                disabled={busy !== null || !isConfigured || !hasLinkedChats}
                onClick={() => void handleSendTest()}
                className={`jg-action-spring flex items-center gap-2 rounded-xl border border-[#A6FF00]/50 p-2 text-left transition hover:border-[#A6FF00] disabled:opacity-45 ${subCls}`}
              >
                <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-lg border border-[#A6FF00]/35 p-0.5">
                  {busy === "test" ? (
                    <Loader2 size={16} className="animate-spin text-[#A6FF00]" />
                  ) : (
                    <Send size={15} className="text-[#A6FF00]" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[11.5px] font-extrabold text-[#A6FF00]">ทดสอบสัญญาณ</p>
                  <p className={`truncate text-[10px] ${mutedText}`}>เช็กปุ่มเมนูบอท</p>
                </div>
              </button>
            </div>

            {/* Team Megaphone Box */}
            <div className={`rounded-xl border p-2.5 ${subCls}`}>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                  <Megaphone size={13} className="text-[#FFC400]" />
                  <span>ประกาศข้อความด่วนเข้ากลุ่มทีมงาน (Team Megaphone)</span>
                </span>
                <div className="flex flex-wrap gap-1">
                  {MEGAPHONE_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        unlockSfx();
                        playSfx("tap");
                        setAnnounceText(preset);
                      }}
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold transition hover:border-[#FFC400]/60 ${
                        isDark ? "border-white/12 bg-[#131C20]" : "border-[#0B1114]/12 bg-white"
                      }`}
                    >
                      ข้อความด่วน #{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="tg-megaphone-input"
                  type="text"
                  value={announceText}
                  onChange={(e) => setAnnounceText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && announceText.trim()) {
                      void handleQuickBroadcast("custom_announce");
                    }
                  }}
                  placeholder="พิมพ์ข้อความแจ้งพนักงานในกลุ่ม Telegram เช่น เติมน้ำแดงตู้หน้า 10 ขวด..."
                  className={inputCls}
                />
                <button
                  type="button"
                  id="tg-megaphone-send"
                  disabled={busy !== null || !announceText.trim() || !isConfigured || !hasLinkedChats}
                  onClick={() => void handleQuickBroadcast("custom_announce")}
                  className={`jg-action-spring inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-black transition disabled:opacity-45 ${
                    announceText.trim() && isConfigured && hasLinkedChats
                      ? "jg-step-cta-beacon bg-[#A6FF00] text-[#050816]"
                      : "bg-[#00E676] text-[#050816]"
                  }`}
                >
                  {busy === "bc-custom_announce" ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Send size={14} />
                  )}
                  <span>ส่งเข้ากลุ่มทันที</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          SECTION 2 & 3 (2-Column Desktop Grid):
          LEFT: QR PAIRING & LINKED CHATS | RIGHT: 7-SWITCH REAL-TIME SYNC MATRIX
         ===================================================================== */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* LEFT: QR Pairing + Linked Staff Chats */}
        <section
          id="tg-section-pairing"
          data-smart-section="ผูกแชท QR"
          className={`rounded-2xl border p-3 lg:col-span-6 ${cardCls} ${
            currentStep === 2 ? "jg-step-active-cyan" : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-xl border border-[#00D4FF]/45 p-0.5">
                <QrCode size={17} className="text-[#00D4FF]" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-black">
                  สแกน QR ผูกแชททีมงาน &amp; จัดการสิทธิ์แจ้งเตือน
                </h2>
                <p className={`truncate text-[11px] ${mutedText}`}>
                  สแกนเปิดบอทในมือถือ แล้วส่ง /login ตามด้วยรหัส PIN ร้านเพื่อซิงก์ทันที
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleSection("pairing")}
              aria-expanded={!collapsed.pairing}
              className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg border px-2 text-[10.5px] font-bold ${subCls}`}
            >
              {collapsed.pairing ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              <span>{collapsed.pairing ? "กาง" : "ย่อ"}</span>
            </button>
          </div>

          {!collapsed.pairing && (
            <div className="mt-3 grid gap-2.5">
              {/* QR + Magic Link Pairing Box */}
              <div className={`flex flex-col items-center gap-3 rounded-xl border p-3 sm:flex-row ${subCls}`}>
                <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#00D4FF]/40 bg-white p-1.5 shadow-sm">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Telegram Bot Pairing QR"
                      width={92}
                      height={92}
                      className="size-full object-contain"
                    />
                  ) : (
                    <QrCode size={36} className="text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
                  <p className="text-xs font-extrabold">
                    {deepLink
                      ? `บอทพร้อมผูกแชท: @${status?.bot?.username}`
                      : "สแกนหรือเปิด @BotFather เพื่อรับโทเคนบอท"}
                  </p>
                  <p className={`text-[11px] leading-snug ${mutedText}`}>
                    1) สแกน QR หรือกดปุ่มเปิดแชทบอท · 2) ส่งคำสั่ง{" "}
                    <code className="rounded bg-black/20 px-1.5 py-0.5 font-sans tabular-nums text-[#A6FF00]">
                      /login รหัสPINร้าน
                    </code>{" "}
                    (เพิ่มบอทเข้ากลุ่มร้านแล้วพิมพ์ในกลุ่มได้เช่นกัน)
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 sm:justify-start">
                    {deepLink && (
                      <a
                        href={deepLink}
                        target="_blank"
                        rel="noreferrer"
                        className="jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#00D4FF] px-3 text-[11px] font-black text-[#050816]"
                      >
                        <span>เปิดบอทใน Telegram</span>
                        <ExternalLink size={12} />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void copyText(
                          "login-cmd",
                          "/login ",
                          "คัดลอกคำสั่ง /login แล้ว — นำไปวางในแชทบอทตามด้วยรหัส PIN ร้านได้เลย",
                        )
                      }
                      className={`jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold ${
                        isDark ? "border-white/15 bg-[#131C20]" : "border-[#0B1114]/15 bg-white"
                      }`}
                    >
                      {copiedKey === "login-cmd" ? <Check size={12} className="text-[#00E676]" /> : <Copy size={12} />}
                      <span>คัดลอก /login</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Linked Chats List */}
              {(status?.chats.recent.length ?? 0) === 0 ? (
                <div className={`rounded-xl border border-dashed p-3 text-center text-xs ${subCls} ${mutedText}`}>
                  ยังไม่มีแชทพนักงานหรือกลุ่มที่ผูกไว้ · สแกน QR ด้านบนแล้วพิมพ์{" "}
                  <code className="font-mono font-bold text-[#00D4FF]">/login &lt;PIN&gt;</code> เพื่อเริ่มซิงก์
                </div>
              ) : (
                <ul className="grid max-h-[210px] gap-1.5 overflow-y-auto pr-0.5">
                  {status?.chats.recent.map((c) => (
                    <li
                      key={c.chatId}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 ${subCls}`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`size-2 shrink-0 rounded-full ${
                            c.notify ? "bg-[#00E676] shadow-[0_0_8px_#00E676]" : "bg-slate-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold">{c.name || `แชท ${c.chatId}`}</p>
                          <p className={`truncate font-mono text-[10px] ${mutedText}`}>
                            ID: {c.chatId} · {formatDateTime(c.createdAt)}
                          </p>
                        </div>
                      </div>
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void handleToggleChat(c.chatId, !c.notify)}
                          className={`jg-action-spring inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-extrabold transition ${
                            c.notify
                              ? "border-[#00E676]/50 bg-[#00E676]/15 text-[#00E676]"
                              : `${cardCls} ${mutedText}`
                          }`}
                        >
                          {busy === `chat-${c.chatId}` ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : c.notify ? (
                            <Bell size={12} />
                          ) : (
                            <BellOff size={12} />
                          )}
                          <span>{c.notify ? "รับแจ้งเตือน" : "พักอยู่"}</span>
                        </button>
                      ) : (
                        <span className="rounded-full bg-[#00E676]/15 px-2 py-0.5 text-[10px] font-bold text-[#00E676]">
                          {c.notify ? "รับแจ้งเตือน" : "พักอยู่"}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* RIGHT: 7-Switch Real-Time Sync Matrix */}
        <section
          id="tg-section-switches"
          data-smart-section="สวิตช์ซิงก์ 2 ทาง"
          className={`rounded-2xl border p-3 lg:col-span-6 ${cardCls}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-xl border border-[#00E676]/45 p-0.5">
                <Zap size={17} className="text-[#A6FF00]" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-black">
                  สวิตช์ซิงก์อัตโนมัติ หน้าเว็บ ↔ Telegram (0ms)
                </h2>
                <p className={`truncate text-[11px] ${mutedText}`}>
                  เลือกเปิด-ปิดเหตุการณ์ที่ต้องการให้บอทส่งเข้ากลุ่มอัตโนมัติได้ทันที
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleSection("switches")}
              aria-expanded={!collapsed.switches}
              className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg border px-2 text-[10.5px] font-bold ${subCls}`}
            >
              {collapsed.switches ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              <span>{collapsed.switches ? "กาง" : "ย่อ"}</span>
            </button>
          </div>

          {!collapsed.switches && (
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {TELEGRAM_NOTIFY_SWITCHES.map((sw) => {
                const on = activeMatrix[sw.key];
                return (
                  <button
                    key={sw.key}
                    type="button"
                    id={`tg-switch-${sw.key}`}
                    role="switch"
                    aria-checked={on}
                    onClick={() => void handleToggleNotifySwitch(sw.key)}
                    className={`jg-action-spring flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      on
                        ? isDark
                          ? "border-[#00E676]/45 bg-[#00E676]/10"
                          : "border-emerald-600/40 bg-emerald-500/10"
                        : `${subCls} opacity-75`
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold">{sw.label}</p>
                      <p className={`truncate text-[10px] ${mutedText}`}>{sw.sub}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-black ${
                        on
                          ? "bg-[#00E676] text-[#050816]"
                          : isDark
                            ? "bg-white/10 text-[#9AB0A8]"
                            : "bg-black/10 text-slate-600"
                      }`}
                    >
                      {on ? "เปิดซิงก์" : "ปิด"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* =====================================================================
          SECTION 4 & 5 (2-Column Desktop Grid):
          LEFT: LIVE 2-WAY ACTIVITY FEED | RIGHT: INTERACTIVE TELEGRAM CHAT SIMULATOR
         ===================================================================== */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* LEFT: Live 2-Way Sync Activity Feed */}
        <section
          id="tg-section-feed"
          data-smart-section="ฟีดซิงก์สด"
          className={`rounded-2xl border p-3 lg:col-span-5 ${cardCls}`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-xl border border-[#00D4FF]/45 p-0.5">
                <Radio size={16} className="text-[#00D4FF]" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-black">
                  ฟีดซิงก์สด 2 ทาง (Telegram ↔ หลังบ้าน)
                </h2>
                <p className={`truncate text-[11px] ${mutedText}`}>
                  รายการขาย รายจ่าย สลิป และสต๊อกล่าสุดที่ซิงก์ร่วมกัน
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleSection("feed")}
              aria-expanded={!collapsed.feed}
              className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg border px-2 text-[10.5px] font-bold ${subCls}`}
            >
              {collapsed.feed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
              <span>{collapsed.feed ? "กาง" : "ย่อ"}</span>
            </button>
          </div>

          {!collapsed.feed && (
            <div className="mt-3">
              {(status?.recentActivity?.length ?? 0) === 0 ? (
                <div className={`rounded-xl border border-dashed p-4 text-center text-xs ${subCls} ${mutedText}`}>
                  ยังไม่มีรายการเคลื่อนไหวล่าสุด · เมื่อขาย POS ลงรายจ่าย หรือสั่งบอทในแชท รายการจะขึ้นที่นี่แบบสดๆ
                </div>
              ) : (
                <ul className="grid max-h-[290px] gap-1.5 overflow-y-auto pr-0.5">
                  {status?.recentActivity.map((act) => {
                    const fromTg = act.source === "telegram";
                    return (
                      <li
                        key={act.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${subCls}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 font-sans tabular-nums text-[9.5px] font-black ${
                                fromTg
                                  ? "bg-[#00D4FF]/20 text-[#00D4FF]"
                                  : "bg-[#00E676]/20 text-[#00E676]"
                              }`}
                            >
                              {fromTg ? "TG → เว็บ" : "เว็บ → TG"}
                            </span>
                            <p className="truncate text-xs font-extrabold">{act.title}</p>
                          </div>
                          <p className={`mt-0.5 truncate text-[10.5px] ${mutedText}`}>
                            {act.detail} · {relativeTime(act.at)}
                          </p>
                        </div>
                        {act.amount !== null && (
                          <span
                            className={`shrink-0 font-sans text-xs font-black tabular-nums ${
                              act.amount < 0 ? "text-[#FF3B5C]" : "text-[#00E676]"
                            }`}
                          >
                            {act.amount < 0
                              ? `-฿${Math.abs(Math.round(act.amount)).toLocaleString("th-TH")}`
                              : `+฿${Math.round(act.amount).toLocaleString("th-TH")}`}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* RIGHT: Interactive Telegram Chat Bubble Simulator & AI Vision */}
        <section
          id="tg-section-brain"
          data-smart-section="สมองบอท & จำลองแชท"
          className={`rounded-2xl border p-3 lg:col-span-7 ${cardCls}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-xl border border-purple-400/45 p-0.5">
                <Brain size={17} className="text-[#B266FF]" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-display text-sm font-black">
                  จำลองแชทบอทอัจฉริยะ (Thai Shop Brain + AI Vision OCR)
                </h2>
                <p className={`truncate text-[11px] ${mutedText}`}>
                  ทดลองพิมพ์คุยภาษาคนหน้าร้านแบบสดๆ (ไม่กระทบยอดขายจริง)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                id="bot-ocr-slip-shortcut"
                onClick={() => {
                  unlockSfx();
                  playSfx("tap");
                  if (onNavigateView) onNavigateView("ledger");
                  else void navigate({ to: "/staff", search: { view: "ledger" } });
                }}
                className="jg-action-spring inline-flex min-h-7 items-center gap-1 rounded-lg border border-[#00E676]/45 bg-[#00E676]/12 px-2.5 text-[10.5px] font-extrabold text-[#00E676]"
              >
                <img
                  src={BRAND_ASSETS.ops_modern.scan_qr}
                  alt=""
                  width={15}
                  height={15}
                  decoding="async"
                  className="size-3.5 object-contain"
                />
                <span>สแกนสลิป OCR</span>
              </button>
              <button
                type="button"
                onClick={() => toggleSection("brain")}
                aria-expanded={!collapsed.brain}
                className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg border px-2 text-[10.5px] font-bold ${subCls}`}
              >
                {collapsed.brain ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                <span>{collapsed.brain ? "กาง" : "ย่อ"}</span>
              </button>
            </div>
          </div>

          {!collapsed.brain && (
            <div className="mt-3 grid gap-3 xl:grid-cols-12">
              {/* Telegram Bubble Simulator */}
              <div className={` flex flex-col justify-between rounded-xl border p-2.5 xl:col-span-7 ${subCls}`}>
                <div>
                  <div className="mb-2 flex flex-wrap gap-1">
                    {SIM_SAMPLES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => void runSimulate(s)}
                        className={`rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold transition hover:border-[#00D4FF] ${
                          isDark ? "border-white/12 bg-[#131C20]" : "border-[#0B1114]/12 bg-white"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>

                  {/* Chat Window */}
                  <div
                    id="bot-sim-output"
                    className={`grid max-h-[195px] min-h-[120px] gap-2 overflow-y-auto rounded-xl border p-2.5 ${
                      isDark ? "border-white/10 bg-[#070D10]" : "border-[#0B1114]/10 bg-[#EAF2EE]"
                    }`}
                  >
                    {simHistory.length === 0 ? (
                      <div className={`flex flex-col items-center justify-center py-5 text-center text-[11px] ${mutedText}`}>
                        <Bot size={20} className="mb-1 text-[#00D4FF]" />
                        <span>แตะปุ่มตัวอย่างด้านบน หรือพิมพ์ข้อความด้านล่างเพื่อดูคำตอบของบอท</span>
                      </div>
                    ) : (
                      simHistory.map((turn) => (
                        <div key={turn.id} className="grid gap-1.5 text-xs">
                          <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#00A651] px-3 py-1.5 font-bold text-white">
                            {turn.userText}
                          </div>
                          <div
                            className={`mr-auto max-w-[92%] rounded-2xl rounded-bl-sm border px-3 py-2 ${
                              isDark
                                ? "border-[#00D4FF]/30 bg-[#131C20] text-[#F1F6F4]"
                                : "border-emerald-600/25 bg-white text-[#0B1114]"
                            }`}
                          >
                            <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] font-black text-[#00D4FF]">
                              <span>🐆 JAGUAR BOT · {turn.intent}</span>
                              <span className="opacity-70">{turn.at}</span>
                            </div>
                            <pre className="whitespace-pre-wrap font-sans text-[11.5px] leading-relaxed">
                              {turn.botText}
                            </pre>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="mt-2 flex gap-1.5">
                  <input
                    id="bot-sim-input"
                    type="text"
                    value={simText}
                    onChange={(e) => setSimText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void runSimulate();
                    }}
                    placeholder="พิมพ์ถามบอท เช่น วันนี้ขายได้เท่าไหร่..."
                    className={inputCls}
                  />
                  <button
                    id="bot-sim-btn"
                    type="button"
                    onClick={() => void runSimulate()}
                    disabled={busy !== null || !simText.trim()}
                    className="jg-action-spring inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-[#00D4FF] px-3.5 text-xs font-black text-[#050816] disabled:opacity-45"
                  >
                    {busy === "sim" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    <span>ส่ง</span>
                  </button>
                </div>
              </div>

              {/* Optional AI Vision / LLM Booster */}
              <div className={`rounded-xl border p-2.5 xl:col-span-5 ${subCls}`}>
                <div className="mb-1.5 flex items-center justify-between gap-1">
                  <p className="text-xs font-extrabold">AI Vision เสริมอ่านสลิปยาก</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      status?.ai?.configured
                        ? "bg-[#00E676]/20 text-[#00E676]"
                        : "bg-amber-500/20 text-[#FFC400]"
                    }`}
                  >
                    {status?.ai?.configured ? `${status.ai.provider?.toUpperCase()} พร้อม` : "สมองไทยในตัว"}
                  </span>
                </div>
                <p className={`mb-2 text-[10.5px] leading-snug ${mutedText}`}>
                  ระบบอ่านสลิปและเข้าใจภาษาไทยได้ทันทีโดยไม่ต้องใส่คีย์ แต่สามารถเพิ่มคีย์{" "}
                  <code className="font-mono text-[#00D4FF]">xAI / Gemini / OpenAI / Groq</code> เพื่อช่วยอ่านสลิปเบลอหรือถาม-ตอบอิสระได้
                </p>
                {isOwner ? (
                  <div className="grid gap-1.5">
                    <input
                      type="password"
                      value={aiApiKey}
                      onChange={(e) => setAiApiKey(e.target.value)}
                      placeholder={
                        status?.ai?.configured ? "•••••••• (วางคีย์ใหม่เพื่อเปลี่ยน)" : "วาง API Key (xai-... / AIza... / sk-...)"
                      }
                      className={inputCls}
                    />
                    <input
                      type="text"
                      value={aiModel}
                      onChange={(e) => setAiModel(e.target.value)}
                      placeholder="Model (เว้นว่างให้เลือกอัตโนมัติได้)"
                      className={inputCls}
                    />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => void saveAiConfig()}
                        disabled={busy !== null || (!aiApiKey.trim() && !aiModel.trim())}
                        className="jg-action-spring inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#00E676] px-3 text-[11px] font-black text-[#050816] disabled:opacity-45"
                      >
                        {busy === "ai" ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                        <span>บันทึกคีย์ AI</span>
                      </button>
                      {status?.ai?.source === "db" && (
                        <button
                          type="button"
                          onClick={() => void clearAiConfig()}
                          disabled={busy !== null}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 text-[11px] font-bold text-rose-400"
                        >
                          <Trash2 size={12} /> ล้างคีย์
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className={`text-[11px] ${mutedText}`}>เฉพาะเจ้าของร้านเท่านั้นที่ตั้งค่าคีย์ AI ได้</p>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* =====================================================================
          SECTION 6: 1-CLICK BOT TOKEN & WEBHOOK AUTO-CONNECT + COMMAND SHEET
         ===================================================================== */}
      <section
        id="tg-section-connect"
        data-smart-section="ตั้งค่าโทเคน & Webhook"
        className={`rounded-2xl border p-3 ${cardCls} ${
          currentStep === 1 ? "jg-step-active-glow" : ""
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="jg-mini-icon-pod grid size-8 shrink-0 place-items-center rounded-xl border border-amber-400/45 p-0.5">
              <Link2 size={16} className="text-[#FFC400]" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-sm font-black">
                ตั้งค่าโทเคน @BotFather &amp; ผูก Webhook อัตโนมัติในคลิกเดียว
              </h2>
              <p className={`truncate text-[11px] ${mutedText}`}>
                วางโทเคนบอทแล้วกดเชื่อมต่ออัตโนมัติได้ทันทีโดยไม่ต้องแก้ตัวแปรระบบและไม่ต้อง Redeploy
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleSection("connect")}
            aria-expanded={!collapsed.connect}
            className={`inline-flex min-h-7 shrink-0 items-center gap-0.5 rounded-lg border px-2 text-[10.5px] font-bold ${subCls}`}
          >
            {collapsed.connect ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
            <span>{collapsed.connect ? "กาง" : "ย่อ"}</span>
          </button>
        </div>

        {!collapsed.connect && (
          <div className="mt-3 grid gap-3">
            {isOwner ? (
              <div className={`grid gap-2.5 rounded-xl border p-3 lg:grid-cols-12 ${subCls}`}>
                <label className="grid gap-1 text-[11px] font-bold lg:col-span-5">
                  <span>
                    1. Bot Token จาก @BotFather{" "}
                    <span className="text-[#00E676]">
                      ({isConfigured ? `เชื่อมต่อแล้ว · แหล่ง: ${status?.tokenSource?.toUpperCase()}` : "ยังไม่ได้ใส่"})
                    </span>
                  </span>
                  <input
                    id="tg-bot-token-input"
                    type="password"
                    value={botTokenInput}
                    onChange={(e) => setBotTokenInput(e.target.value)}
                    placeholder={
                      status?.tokenPreview
                        ? `${status.tokenPreview} (วางใหม่เมื่อต้องการเปลี่ยนบอท)`
                        : "เช่น 1234567890:AAHxyz..."
                    }
                    className={inputCls}
                  />
                </label>

                <label className="grid gap-1 text-[11px] font-bold lg:col-span-5">
                  <span>2. ลิงก์ Webhook ร้าน (HTTPS อัตโนมัติ)</span>
                  <input
                    id="tg-webhook-url-input"
                    type="url"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://jaguarspk-ops.vercel.app/api/telegram"
                    className={inputCls}
                  />
                </label>

                <div className="flex flex-wrap items-end gap-1.5 lg:col-span-2">
                  <button
                    type="button"
                    id="tg-one-tap-connect-btn"
                    disabled={busy !== null || (!botTokenInput.trim() && !isConfigured)}
                    onClick={() => void handleOneTapConnect(true)}
                    className={`jg-action-spring inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black transition disabled:opacity-45 ${
                      currentStep === 1
                        ? "jg-step-cta-beacon bg-[#A6FF00] text-[#050816]"
                        : "bg-[#00E676] text-[#050816]"
                    }`}
                  >
                    {busy === "connect-auto" ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Zap size={14} />
                    )}
                    <span>เชื่อมอัตโนมัติ 1 คลิก</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-[11px] lg:col-span-12">
                  <div className={`flex flex-wrap items-center gap-3 ${mutedText}`}>
                    <span>
                      Webhook ปัจจุบัน:{" "}
                      <strong className={hasWebhook ? "text-[#00E676]" : "text-[#FFC400]"}>
                        {status?.webhook?.url || "ยังไม่ได้ผูก"}
                      </strong>
                    </span>
                    {status?.webhook?.lastError && (
                      <span className="text-rose-400">
                        แจ้งเตือนล่าสุด: {status.webhook.lastError}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isConfigured && webhookUrl.trim() && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleSaveWebhookOnly()}
                        className={`inline-flex min-h-7 items-center gap-1 rounded-lg border px-2.5 text-[10.5px] font-bold ${cardCls}`}
                      >
                        <Webhook size={11} /> อัปเดตเฉพาะ Webhook
                      </button>
                    )}
                    {hasWebhook && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleDeleteWebhook()}
                        className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-rose-500/35 px-2.5 text-[10.5px] font-bold text-rose-400"
                      >
                        <Trash2 size={11} /> ยกเลิก Webhook
                      </button>
                    )}
                    {status?.tokenSource === "db" && (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleClearDbToken()}
                        className="inline-flex min-h-7 items-center gap-1 rounded-lg border border-amber-500/35 px-2.5 text-[10.5px] font-bold text-amber-400"
                      >
                        ล้างโทเคนในฐานข้อมูล
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMessengerDrawer((v) => !v)}
                      className={`inline-flex min-h-7 items-center gap-1 rounded-lg border px-2.5 text-[10.5px] font-bold ${cardCls}`}
                    >
                      <MessageSquare size={11} className="text-[#00D4FF]" />
                      <span>{showMessengerDrawer ? "ซ่อนตั้งค่า Messenger" : "ตั้งค่า Messenger Group เสริม"}</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <p className={`rounded-xl border p-2.5 text-xs ${subCls} ${mutedText}`}>
                เฉพาะเจ้าของร้านเท่านั้นที่แก้ไข Bot Token และ Webhook ได้ (พนักงานสามารถยิงการ์ดด่วนและจำลองแชทบอทด้านบนได้เต็มรูปแบบ)
              </p>
            )}

            {/* Collapsible Optional Facebook Messenger Group Relay */}
            {showMessengerDrawer && isOwner && (
              <div className={`jg-pop-in grid gap-2.5 rounded-xl border p-3 sm:grid-cols-3 ${subCls}`}>
                <div className="sm:col-span-3 flex items-center justify-between">
                  <p className="text-xs font-extrabold text-[#00D4FF]">
                    เชื่อม Facebook Messenger &amp; Group Relay เสริม (ส่งการ์ดคู่กับ Telegram อัตโนมัติ)
                  </p>
                  <span className="text-[10.5px] font-bold text-[#00E676]">
                    {status?.messenger?.configured ? "เชื่อมต่อแล้ว" : "ทางเลือกเสริม"}
                  </span>
                </div>
                <input
                  type="password"
                  value={fbPageToken}
                  onChange={(e) => setFbPageToken(e.target.value)}
                  placeholder="Page Access Token (EAA...)"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={fbGroupThreadId}
                  onChange={(e) => setFbGroupThreadId(e.target.value)}
                  placeholder="Group Thread ID (เช่น t_123...)"
                  className={inputCls}
                />
                <input
                  type="url"
                  value={fbGroupWebhookUrl}
                  onChange={(e) => setFbGroupWebhookUrl(e.target.value)}
                  placeholder="Group Relay Webhook URL (Make/n8n)"
                  className={inputCls}
                />
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold">
                    <input
                      type="checkbox"
                      checked={fbGroupBroadcast}
                      onChange={(e) => setFbGroupBroadcast(e.target.checked)}
                      className="size-4 accent-[#00E676]"
                    />
                    <span>ส่งการ์ด Cyber-Chill เข้า Messenger Group พร้อมกับ Telegram อัตโนมัติ</span>
                  </label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void testFbGroup()}
                      className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-3 text-[11px] font-bold ${cardCls}`}
                    >
                      <Send size={12} /> ทดสอบกลุ่มเฟส
                    </button>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void saveFbConfig()}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-[#00E676] px-3 text-[11px] font-black text-[#050816]"
                    >
                      <CheckCircle2 size={12} /> บันทึกค่า Messenger
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Compact Command Cheat-Sheet (Tap any command to copy or test!) */}
            <div className={`rounded-xl border p-2.5 ${subCls}`}>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-extrabold">
                <Pin size={12} className="text-[#A6FF00]" />
                <span>โพยคำสั่งลัดทีมงาน (แตะที่คำสั่งเพื่อทดลองรันในช่องจำลองแชททันที)</span>
              </p>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                {COMMANDS.map((c) => {
                  const firstSample = c.cmd.split("·")[0].trim();
                  return (
                    <button
                      key={c.cmd}
                      type="button"
                      onClick={() => {
                        setCollapsed((p) => ({ ...p, brain: false }));
                        void runSimulate(firstSample);
                      }}
                      className={`jg-action-spring flex flex-col justify-between rounded-xl border p-2 text-left transition hover:border-[#00D4FF]/60 ${
                        isDark ? "border-white/10 bg-[#131C20]/80" : "border-[#0B1114]/10 bg-white"
                      }`}
                    >
                      <code className="font-mono text-[11px] font-black text-[#00D4FF]">{c.cmd}</code>
                      <span className={`mt-0.5 text-[10px] leading-snug ${mutedText}`}>{c.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
