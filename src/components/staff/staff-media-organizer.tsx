import { useCallback, useMemo, useRef, useState } from "react";
import { StaffFilledIcon, type StaffFilledIconName } from "./staff-filled-icons";
import { STAFF_VIBRANT_ICONS } from "@/lib/staff-vibrant-icons";
import { ocrSlip } from "@/lib/slip-ocr";
import { playSfx, unlockSfx } from "@/lib/sfx";
import { playStaffTxSound } from "@/lib/staff-tx-sound";
import {
  STAFF_MEDIA_CATEGORIES,
  STAFF_MEDIA_CATEGORY_LABEL,
  analyzeStaffMedia,
  formatStaffMediaBytes,
  loadStaffMediaRecords,
  makeStaffMediaThumb,
  saveStaffMediaRecords,
  staffMediaChecklist,
  staffMediaManifestCsv,
  staffMediaManifestJson,
  summarizeStaffMedia,
  type StaffMediaCategory,
  type StaffMediaRecord,
} from "@/lib/staff-media-organizer";

const CATEGORY_ICON: Record<StaffMediaCategory, StaffFilledIconName> = {
  slip: "slip",
  receipt: "receipt",
  stock: "stock",
  docs: "docs",
  other: "files",
};

function downloadText(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function StaffMediaOrganizer() {
  const photoRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<StaffMediaRecord[]>(() => loadStaffMediaRecords());
  const [filter, setFilter] = useState<StaffMediaCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [notice, setNotice] = useState("");

  const persist = useCallback((next: StaffMediaRecord[]) => {
    setItems(next);
    saveStaffMediaRecords(next);
  }, []);

  const ingest = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList?.length) return;
      unlockSfx();
      playSfx("tap");
      setBusy(true);
      const next = [...items];
      try {
        for (const file of Array.from(fileList)) {
          setProgress(`กำลังวิเคราะห์ ${file.name}`);
          const preview = await makeStaffMediaThumb(file);
          let text: string | null = null;
          if (file.type.startsWith("image/")) {
            try {
              const ocr = await ocrSlip(file);
              text = ocr.raw;
            } catch {
              text = null;
            }
          } else if (/json|csv|text/i.test(file.type) || /\.(txt|csv|json)$/i.test(file.name)) {
            try {
              text = (await file.text()).slice(0, 4000);
            } catch {
              text = null;
            }
          }
          const analysis = analyzeStaffMedia({
            name: file.name,
            mime: file.type,
            size: file.size,
            width: preview.width,
            height: preview.height,
            text,
          });
          next.unshift({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            suggestedName: analysis.suggestedName,
            mime: file.type || "application/octet-stream",
            size: file.size,
            category: analysis.category,
            tags: analysis.tags,
            width: preview.width,
            height: preview.height,
            addedAt: new Date().toISOString(),
            notes: analysis.notes,
            thumb: preview.thumb,
          });
        }
        persist(next);
        playStaffTxSound("status");
        setNotice(`จัดระเบียบแล้ว ${fileList.length} ไฟล์`);
      } catch {
        playStaffTxSound("error");
        setNotice("กรุณาตรวจสอบรายการอีกครั้งค่ะ");
      } finally {
        setBusy(false);
        setProgress("");
        if (photoRef.current) photoRef.current.value = "";
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [items, persist],
  );

  const summary = useMemo(() => summarizeStaffMedia(items), [items]);
  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("th-TH");
    return items.filter((item) => {
      if (filter !== "all" && item.category !== filter) return false;
      if (!q) return true;
      return `${item.name} ${item.suggestedName} ${item.tags.join(" ")} ${item.notes}`
        .toLocaleLowerCase("th-TH")
        .includes(q);
    });
  }, [filter, items, query]);

  const updateItem = (id: string, patch: Partial<StaffMediaRecord>) => {
    persist(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  return (
    <section id="staff-media-organizer" className="sf-media" aria-label="อัลบั้มและจัดระเบียบไฟล์">
      <header className="sf-media-hero">
        <span className="sf-media-hero-ico" data-domain="ops">
          <img src={STAFF_VIBRANT_ICONS.album} alt="" width={44} height={44} decoding="async" />
        </span>
        <div>
          <p className="sf-media-kicker">มือถือ · อัลบั้ม · ไฟล์ร้าน</p>
          <h2>อัลบั้มและจัดระเบียบไฟล์</h2>
          <p>เลือกจากคลังรูปหรือไฟล์ในเครื่อง แล้วระบบจะจัดหมวด สลิป ใบเสร็จ สต็อก และเอกสารให้อัตโนมัติ</p>
        </div>
      </header>

      <div className="sf-media-pick">
        <button
          type="button"
          className="sf-media-btn is-primary"
          onClick={() => photoRef.current?.click()}
          disabled={busy}
        >
          <StaffFilledIcon name="camera" size={26} />
          เลือกจากอัลบั้มมือถือ
        </button>
        <button
          type="button"
          className="sf-media-btn"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
        >
          <StaffFilledIcon name="files" size={26} />
          เลือกไฟล์เอกสาร
        </button>
        <input
          ref={photoRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void ingest(e.target.files)}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*,.pdf,.csv,.xlsx,.txt,.json"
          multiple
          hidden
          onChange={(e) => void ingest(e.target.files)}
        />
      </div>

      {busy && <p className="sf-media-progress">{progress || "กำลังจัดระเบียบ..."}</p>}
      {notice && <p className="sf-media-notice">{notice}</p>}

      <div className="sf-media-summary">
        <article>
          <strong>{summary.total}</strong>
          <span>รายการ</span>
        </article>
        <article>
          <strong>{formatStaffMediaBytes(summary.totalSize)}</strong>
          <span>ขนาดรวม</span>
        </article>
        {STAFF_MEDIA_CATEGORIES.map((cat) => (
          <article key={cat} data-cat={cat}>
            <strong>{summary.counts[cat]}</strong>
            <span>{STAFF_MEDIA_CATEGORY_LABEL[cat]}</span>
          </article>
        ))}
      </div>

      <div className="sf-media-toolbar">
        <label className="sf-media-search">
          <StaffFilledIcon name="search" size={20} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาชื่อ แท็ก หรือหมวด"
            aria-label="ค้นหาไฟล์ที่จัดแล้ว"
          />
        </label>
        <div className="sf-media-filters" role="tablist" aria-label="กรองตามหมวด">
          <button
            type="button"
            className={filter === "all" ? "is-on" : ""}
            onClick={() => setFilter("all")}
          >
            ทั้งหมด
          </button>
          {STAFF_MEDIA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={filter === cat ? "is-on" : ""}
              onClick={() => setFilter(cat)}
            >
              {STAFF_MEDIA_CATEGORY_LABEL[cat]}
            </button>
          ))}
        </div>
      </div>

      <div className="sf-media-export">
        <button
          type="button"
          className="sf-media-btn"
          onClick={() => downloadText("jaguar-media-manifest.json", staffMediaManifestJson(items), "application/json")}
        >
          <StaffFilledIcon name="download" size={22} />
          ส่งออก JSON
        </button>
        <button
          type="button"
          className="sf-media-btn"
          onClick={() => downloadText("jaguar-media-manifest.csv", staffMediaManifestCsv(items), "text/csv")}
        >
          <StaffFilledIcon name="docs" size={22} />
          ส่งออก CSV
        </button>
        <button
          type="button"
          className="sf-media-btn"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(staffMediaChecklist(items));
              setNotice("คัดลอกเช็กลิสต์แล้ว");
              playSfx("save");
            } catch {
              playStaffTxSound("error");
            }
          }}
        >
          <StaffFilledIcon name="copy" size={22} />
          คัดลอกเช็กลิสต์
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="sf-media-empty">
          <img src={STAFF_VIBRANT_ICONS.album} alt="" width={56} height={56} decoding="async" />
          <p>ยังไม่มีไฟล์ในชุดนี้ กดเลือกจากอัลบั้มมือถือเพื่อเริ่มจัดระเบียบ</p>
        </div>
      ) : (
        <ul className="sf-media-list">
          {visible.map((item) => (
            <li key={item.id} className="sf-media-card" data-cat={item.category}>
              <div className="sf-media-thumb">
                {item.thumb ? (
                  <img src={item.thumb} alt="" width={72} height={72} />
                ) : (
                  <StaffFilledIcon name={CATEGORY_ICON[item.category]} size={32} />
                )}
              </div>
              <div className="sf-media-copy">
                <strong>{item.name}</strong>
                <span>
                  {STAFF_MEDIA_CATEGORY_LABEL[item.category]} · {formatStaffMediaBytes(item.size)}
                  {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                </span>
                <span className="sf-media-suggest">ชื่อแนะนำ: {item.suggestedName}</span>
                <p>{item.notes}</p>
                <label>
                  หมวด
                  <select
                    value={item.category}
                    onChange={(e) =>
                      updateItem(item.id, { category: e.target.value as StaffMediaCategory })
                    }
                  >
                    {STAFF_MEDIA_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {STAFF_MEDIA_CATEGORY_LABEL[cat]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  แท็ก
                  <input
                    value={item.tags.join(", ")}
                    onChange={(e) =>
                      updateItem(item.id, {
                        tags: e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </label>
              </div>
              <button
                type="button"
                className="sf-media-remove"
                aria-label={`ลบ ${item.name} ออกจากรายการจัดระเบียบ`}
                onClick={() => persist(items.filter((row) => row.id !== item.id))}
              >
                ลบ
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
