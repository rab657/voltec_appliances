"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Review screen for the WhatsApp reply assistant: what it drafted or sent, and
// which chats it handed to Raheel. Read it in shadow mode before switching on.

type Item = {
  at: string; wa_id: string; name: string | null; customer_said: string | null;
  kind: string; reply: string | null; reason: string | null; summary: string | null; sent: boolean;
  source: string | null; photo: string | null; voice: boolean;
};

const KIND: Record<string, { label: string; bg: string; fg: string }> = {
  reply: { label: "Replied", bg: "#D1FAE5", fg: "#065F46" },
  handoff: { label: "Handed to Raheel", bg: "#FEF3C7", fg: "#92400E" },
  ignore: { label: "Stayed quiet", bg: "#F3F4F6", fg: "#4B5563" },
  "shadow-reply": { label: "Draft reply", bg: "#DBEAFE", fg: "#1E40AF" },
  "shadow-handoff": { label: "Draft hand-over", bg: "#EDE9FE", fg: "#5B21B6" },
  "shadow-ignore": { label: "Draft: stay quiet", bg: "#F3F4F6", fg: "#4B5563" },
  error: { label: "Error", bg: "#FEE2E2", fg: "#991B1B" },
  "send-failed": { label: "Send failed", bg: "#FEE2E2", fg: "#991B1B" },
};

export default function AdminWhatsappPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [onlyHandoffs, setOnlyHandoffs] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/whatsapp", { cache: "no-store" });
    if (res.status === 401) { setNeedLogin(true); return; }
    const d = await res.json();
    setItems(d.items || []);
  }
  useEffect(() => { load(); }, []);

  if (needLogin) {
    return (
      <div style={{ maxWidth: 480, margin: "80px auto", textAlign: "center", fontFamily: "system-ui" }}>
        <h1>WhatsApp assistant</h1>
        <p>Please <Link href="/admin/login" style={{ color: "#1E40AF" }}>log in</Link> to view it.</p>
      </div>
    );
  }

  const shown = (items ?? []).filter((i) => !onlyHandoffs || i.kind.endsWith("handoff"));
  const handoffs = (items ?? []).filter((i) => i.kind.endsWith("handoff")).length;

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 16px", fontFamily: "system-ui", color: "#1a1a1a" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 6 }}>
        <h1 style={{ margin: 0 }}>WhatsApp assistant</h1>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <Link href="/admin" style={{ color: "#555", fontSize: 14 }}>← Admin</Link>
          <label style={{ fontSize: 14 }}>
            <input type="checkbox" checked={onlyHandoffs} onChange={(e) => setOnlyHandoffs(e.target.checked)} /> Hand-overs only
          </label>
          <button onClick={load} style={{ padding: "8px 14px", borderRadius: 8, border: "1px solid #ddd", background: "#fff", cursor: "pointer" }}>Refresh</button>
        </div>
      </div>
      <p style={{ color: "#666", marginTop: 0 }}>
        {items == null ? "Loading…" : `Last 7 days: ${items.length} decisions · ${handoffs} handed to Raheel`}
      </p>
      {items != null && items.length === 0 && (
        <p style={{ color: "#888" }}>Nothing yet. The assistant is off, or no one has written since it was switched on.</p>
      )}

      {shown.map((i, n) => {
        const k = KIND[i.kind] || KIND.error;
        return (
          <div key={n} style={{ borderBottom: "1px solid #eee", padding: "14px 0", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 13, color: "#666" }}>
              <span style={{ background: k.bg, color: k.fg, padding: "2px 10px", borderRadius: 999, fontWeight: 600 }}>{k.label}</span>
              {i.reason && <span>reason: {i.reason}</span>}
              {i.source && <span>by: {i.source}</span>}
              {i.voice && <span>voice note (transcribed)</span>}
              <span>{new Date(i.at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>
              <a href={`https://wa.me/${i.wa_id}`} target="_blank" rel="noopener" style={{ color: "#1FA855" }}>
                {i.name || `+${i.wa_id}`}
              </a>
            </div>
            {i.customer_said && <div style={{ fontSize: 14 }}><strong>Customer:</strong> {i.customer_said}</div>}
            {i.reply && (
              <div style={{ fontSize: 14, whiteSpace: "pre-wrap", background: "#F9FAFB", borderRadius: 8, padding: "8px 10px" }}>
                <strong>{i.sent ? "Sent" : "Would send"}:</strong> {i.reply}
                {i.photo && (
                  <div style={{ marginTop: 6 }}>
                    <a href={i.photo} target="_blank" rel="noopener" style={{ color: "#1E40AF", fontSize: 13 }}>+ product photo</a>
                  </div>
                )}
              </div>
            )}
            {i.summary && <div style={{ fontSize: 13, color: "#555" }}>Note for Raheel: {i.summary}</div>}
          </div>
        );
      })}
    </div>
  );
}
