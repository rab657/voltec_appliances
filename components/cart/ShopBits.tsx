"use client";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";

/** Checkout + order pages: hide the site chrome (header, footer, contact rail) for a focused flow. */
export function ShopFlow() {
  useEffect(() => {
    document.documentElement.classList.add("is-shopflow");
    return () => document.documentElement.classList.remove("is-shopflow");
  }, []);
  return null;
}

/** "Copy" next to a bank detail. */
export function CopyBtn({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`od-copy ${done ? "is-done" : ""}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          const t = document.createElement("textarea");
          t.value = value;
          document.body.appendChild(t);
          t.select();
          document.execCommand("copy");
          t.remove();
        }
        setDone(true);
        track("copy_bank_detail", { field: label });
        setTimeout(() => setDone(false), 1600);
      }}
      aria-label={`Copy ${label}`}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

/** The WhatsApp button on the order page; logs which step the buyer used it for. */
export function OrderWaButton({ href, label, step, refId, className = "od-wa" }: { href: string; label: string; step: string; refId: string; className?: string }) {
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noopener"
      onClick={() => track("whatsapp_click", { from: `order-${step}`, order_id: refId })}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
        <path d="M17.5 14.4c-.3-.1-1.8-.9-2-1s-.5-.1-.7.1-.8 1-.9 1.2-.3.2-.6.1a8.2 8.2 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.6l.4-.5.3-.5v-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.1 1.1 0 0 0-.8.4 3.4 3.4 0 0 0-1 2.5 5.9 5.9 0 0 0 1.2 3.1 13.5 13.5 0 0 0 5.2 4.6c.7.3 1.3.5 1.7.6a4.1 4.1 0 0 0 1.9.1 3.1 3.1 0 0 0 2-1.4 2.5 2.5 0 0 0 .2-1.4c-.1-.1-.3-.2-.6-.4zM12 21.8a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 1 1 12 21.8zm8.4-18.2A11.8 11.8 0 0 0 1.8 17.9L.1 24l6.3-1.6a11.8 11.8 0 0 0 5.6 1.4 11.8 11.8 0 0 0 8.4-20.2z" />
      </svg>
      <span>{label}</span>
    </a>
  );
}
