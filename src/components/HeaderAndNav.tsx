import React from "react";

import { ASSETS } from "../data/initialData";
import type { AppTab, MainPage } from "../types/medai";

interface HeaderAndNavProps {
  mainPage: MainPage;
  onSelectMainPage: (page: MainPage) => void;
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenUploadModal: () => void;
  labCount: number;
  briefQuestionCount: number;
  authName?: string;
  onOpenAuth: () => void;
}

export const HeaderAndNav: React.FC<HeaderAndNavProps> = ({
  mainPage,
  onSelectMainPage,
  activeTab,
  onSelectTab,
  isDark,
  onToggleTheme,
  onOpenUploadModal,
  labCount,
  briefQuestionCount,
  authName,
  onOpenAuth,
}) => {
  const sidebarNavItems: {
    id: AppTab;
    label: string;
    mobileLabel: string;
    icon: string;
    badge?: number;
  }[] = [
    { id: "ai-workspace", label: "Workspace", mobileLabel: "Workspace", icon: "dashboard" },
    {
      id: "health-brief",
      label: "Health Brief",
      mobileLabel: "Brief",
      icon: "summarize",
      badge: briefQuestionCount,
    },
    {
      id: "ai-consultation",
      label: "Konsultasi",
      mobileLabel: "Consult",
      icon: "forum",
    },
    {
      id: "skrining",
      label: "Skrining Gejala",
      mobileLabel: "Skrining",
      icon: "assignment_turned_in",
    },
    { id: "jadwal", label: "Jadwal & Tracker", mobileLabel: "Jadwal", icon: "calendar_month" },
  ];

  const isNavActive = (id: AppTab) =>
    activeTab === id || (id === "ai-workspace" && activeTab === "lab-detail");

  return (
    <>
      {/* Top bar: brand, page switch, primary action, theme */}
      <header className="fixed top-0 left-0 right-0 z-40 h-14 lg:h-16 bg-surface-container-lowest border-b border-outline-variant/40 pt-safe">
        <div className="max-w-7xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-3 sm:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectMainPage("prototipe")}
            className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg py-1"
          >
            <div className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center shadow-xs">
              <svg
                viewBox="0 0 24 24"
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" opacity="0.35" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 12h4l2.5-5 4 10 2.5-5H21" />
              </svg>
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-primary">
              MedAI
            </span>
          </button>

          {/* Zone 2: Section navigation on the landing page */}
          {mainPage === "prototipe" ? (
            <nav aria-label="Navigasi Halaman" className="hidden md:flex items-center gap-5 text-sm font-medium">
              {[
                ["layanan", "Layanan"],
                ["cara-kerja", "Cara Kerja"],
                ["tentang", "Tentang MedAI"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}
                  className="min-h-11 text-on-surface-variant hover:text-primary transition-colors"
                >
                  {label}
                </button>
              ))}
            </nav>
          ) : (
            <nav aria-label="Halaman Utama" className="flex items-center gap-4 sm:gap-7 text-sm font-medium">
              <button
                type="button"
                onClick={() => onSelectMainPage("prototipe")}
                className="whitespace-nowrap shrink-0 py-1.5 text-on-surface-variant hover:text-on-surface"
              >
                Prototipe
              </button>
              <button
                type="button"
                aria-current="page"
                className="whitespace-nowrap shrink-0 py-1.5 border-b-2 border-primary text-primary font-semibold"
              >
                Project
              </button>
            </nav>
          )}

          {/* Zone 3: Theme Toggle, Profile & Primary Action */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {mainPage === "project" ? (
              <button
                type="button"
                onClick={onOpenUploadModal}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <span className="material-symbols-outlined text-[17px]">upload_file</span>
                <span>Unggah Lab</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectMainPage("project")}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <span>Buka Project</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            )}

            <button
              type="button"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={onToggleTheme}
              className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">
                {isDark ? "light_mode" : "dark_mode"}
              </span>
            </button>

            {mainPage === "project" && (
              <button
                type="button"
                onClick={onOpenAuth}
                title={authName ? `${authName}, profil akun` : "Buka profil"}
                className="hidden sm:flex w-10 h-10 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-primary"
              >
                <img
                  src={ASSETS.amandaAvatar}
                  alt="Profil pengguna"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-primary/25 bg-surface-container"
                />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Desktop Workspace Tab Bar */}
      {mainPage === "project" && (
        <nav
          aria-label="Navigasi Ruang Kerja"
          className="hidden lg:flex fixed top-16 left-0 right-0 z-30 h-12 items-center border-b border-outline-variant/30 bg-surface-container-lowest"
        >
          <div className="max-w-7xl mx-auto w-full px-6 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {sidebarNavItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`h-12 px-3.5 border-b-2 flex items-center gap-2 text-sm whitespace-nowrap transition-colors ${
                    active
                      ? "border-primary text-primary font-semibold"
                      : "border-transparent text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      active ? "material-symbols-filled" : ""
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="tabular-nums text-xs">{item.badge}</span>
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onSelectTab("lab-detail")}
              aria-current={activeTab === "lab-detail" ? "page" : undefined}
              className={`h-12 px-3.5 border-b-2 flex items-center gap-2 text-sm whitespace-nowrap transition-colors ${
                activeTab === "lab-detail"
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">vital_signs</span>
              <span>Analisis Lab</span>
              <span className="tabular-nums text-xs">{labCount}</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (Shown on Project Page, <= 15% height cap) */}
      {mainPage === "project" && (
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe bg-surface-container-lowest border-t border-outline-variant/40">
          <div className="grid grid-cols-5 items-center h-16 px-1">
            {sidebarNavItems.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onSelectTab(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                    active
                      ? "text-primary font-semibold"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[21px] ${
                      active ? "material-symbols-filled" : ""
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[11px] leading-tight whitespace-nowrap">
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
};
