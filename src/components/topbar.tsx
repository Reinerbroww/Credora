"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CloseIcon, MenuIcon, SearchIcon } from "@/components/icons";
import { LanguageSwitcher } from "@/components/language-switcher";
import { NotificationsMenu } from "@/components/notifications";
import { Avatar } from "@/components/ui";
import { getPageMeta } from "@/lib/nav";
import { useSearch } from "@/lib/search";
import { useI18n } from "@/lib/i18n";
import { useCredora } from "@/lib/store";

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { session } = useCredora();
  const { query, setQuery } = useSearch();
  const { t, role } = useI18n();
  const [draft, setDraft] = useState(query);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const meta = getPageMeta(pathname);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setQuery(draft.trim());
    setMobileSearchOpen(false);
    router.push("/applications");
  };

  const searchInput = (autoFocus: boolean) => (
    <>
      <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setMobileSearchOpen(false);
        }}
        placeholder={t("topbar.searchPlaceholder")}
        title={t("topbar.searchHint")}
        autoFocus={autoFocus}
        className="field h-10 py-0 pl-9 pr-3 text-[13.5px]"
        aria-label={t("topbar.searchAria")}
      />
    </>
  );

  const iconButton =
    "grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-sage/25 hover:text-white";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-near-black/85 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenu}
          className={`${iconButton} lg:hidden`}
          aria-label={t("topbar.openNav")}
        >
          <MenuIcon className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <p className="hidden text-[11px] font-medium uppercase tracking-[0.14em] text-muted/80 sm:block">
            {t(meta.sectionKey)}
          </p>
          <p className="truncate text-[15px] font-semibold text-white">
            {t(meta.titleKey)}
          </p>
        </div>

        <div className="flex-1" />

        <form
          onSubmit={handleSubmit}
          className="relative hidden w-[260px] md:block lg:w-[340px]"
          role="search"
        >
          {searchInput(false)}
        </form>

        <button
          type="button"
          onClick={() => setMobileSearchOpen((open) => !open)}
          className={`${iconButton} md:hidden`}
          aria-label={
            mobileSearchOpen ? t("topbar.closeSearch") : t("topbar.openSearch")
          }
          aria-expanded={mobileSearchOpen}
        >
          {mobileSearchOpen ? (
            <CloseIcon className="h-5 w-5" />
          ) : (
            <SearchIcon className="h-5 w-5" />
          )}
        </button>

        <div className="hidden sm:block">
          <LanguageSwitcher />
        </div>

        <NotificationsMenu />

        <Link
          href="/settings"
          title={t("topbar.profile")}
          aria-label={t("topbar.profile")}
          className="flex min-h-10 shrink-0 items-center gap-2.5 rounded-lg border border-line bg-white/[0.02] py-1 pl-1 pr-1 transition-colors hover:border-sage/25 hover:bg-white/[0.04] sm:pr-2.5"
        >
          <Avatar
            name={session?.full_name ?? t("common.credoraUser")}
            className="h-8 w-8 text-[11px]"
          />
          <span className="hidden leading-tight sm:block">
            <span className="block max-w-[140px] truncate text-[13px] font-medium text-white">
              {session?.full_name ?? t("common.credoraUser")}
            </span>
            <span className="block text-[11.5px] text-muted">
              {role(session?.role ?? "Risk Analyst")}
            </span>
          </span>
        </Link>
      </div>

      {mobileSearchOpen && (
        <form
          onSubmit={handleSubmit}
          role="search"
          className="fade-in relative border-t border-line-soft px-4 py-3 md:hidden"
        >
          <div className="relative">{searchInput(true)}</div>
          <p className="mt-1.5 text-[12px] text-muted">{t("topbar.searchHint")}</p>
        </form>
      )}
    </header>
  );
}
