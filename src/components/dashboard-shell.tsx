"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { FullscreenLoader } from "@/components/fullscreen-loader";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
import { SearchProvider } from "@/lib/search";
import { useI18n } from "@/lib/i18n";
import { useCredora } from "@/lib/store";

export function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { ready, session } = useCredora();
  const { t } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Mobile drawer: close with Esc and stop the page scrolling behind it.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (ready && !session) {
      router.replace("/login");
    }
  }, [ready, session, router]);

  if (!ready) return <FullscreenLoader />;
  if (!session) return <FullscreenLoader />;

  return (
    <SearchProvider>
      <div className="app-shell-bg min-h-screen">
        <a href="#main-content" className="skip-link">
          {t("shell.skipToContent")}
        </a>
        <aside
          aria-label={t("shell.navLabel")}
          className="fixed inset-y-0 left-0 z-40 hidden w-[252px] lg:block"
        >
          <Sidebar />
        </aside>

        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={t("shell.navLabel")}
          >
            <button
              type="button"
              aria-label={t("shell.closeNav")}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <div className="fade-in relative h-full w-[min(300px,85vw)] shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label={t("shell.closeNav")}
                autoFocus
                className="absolute right-3 top-4 z-10 grid h-10 w-10 place-items-center rounded-lg border border-line bg-near-black/60 text-muted hover:text-white"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
              <Sidebar onNavigate={() => setMobileOpen(false)} />
            </div>
          </div>
        )}

        <div className="flex min-h-screen flex-col lg:pl-[252px]">
          <Topbar onMenu={() => setMobileOpen(true)} />
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
          >
            <div className="mx-auto w-full max-w-[1240px]">{children}</div>
          </main>
          <footer className="border-t border-line/60 px-4 py-4 text-[11.5px] text-muted/70 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1240px] flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <span>{t("shell.footerLeft")}</span>
              <span>{t("shell.footerRight")}</span>
            </div>
          </footer>
        </div>
      </div>
    </SearchProvider>
  );
}
