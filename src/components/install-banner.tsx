"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "bdm-install-dismissed-at";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

export function InstallBanner() {
  const [event, setEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [iosHint, setIosHint] = useState(false);

  useEffect(() => {
    const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
    if (dismissedAt && Date.now() - dismissedAt < SEVEN_DAYS) return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return;

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    if (isIos) {
      const timer = window.setTimeout(() => {
        setIosHint(true);
        setVisible(true);
      }, 12000);
      return () => window.clearTimeout(timer);
    }

    const onPrompt = (promptEvent: Event) => {
      promptEvent.preventDefault();
      setEvent(promptEvent as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    const reveal = () => setVisible(true);
    window.addEventListener("bdm:cart-added", reveal);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("bdm:cart-added", reveal);
    };
  }, []);

  if (!visible || (!event && !iosHint)) return null;

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setVisible(false);
  };

  return (
    <div className="fixed inset-x-0 bottom-[4.6rem] z-40 px-3 md:bottom-4">
      <div className="app-shell md:max-w-md">
        <div className="card animate-rise flex items-center gap-3 p-3 shadow-float">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink text-sm font-bold text-sand">
            bd
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-semibold leading-tight">Pasang di layar utama</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted">
              {iosHint
                ? "Ketuk tombol Bagikan, lalu “Tambahkan ke Layar Utama”."
                : "Akses menu lebih cepat, tetap bisa dibuka saat sinyal lemah."}
            </p>
          </div>
          {!iosHint ? (
            <button
              type="button"
              className="btn btn-primary h-9 min-h-0 shrink-0 px-3 text-[11.5px]"
              onClick={async () => {
                if (!event) return;
                await event.prompt();
                const choice = await event.userChoice;
                if (choice.outcome === "accepted") setVisible(false);
                else dismiss();
              }}
            >
              Pasang
            </button>
          ) : null}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Tutup ajakan pasang"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-paper"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
