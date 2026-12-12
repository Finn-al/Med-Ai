import React from "react";

import { ASSETS } from "../data/initialData";
import type { AppTab } from "../types/medai";

interface PrototypePageProps {
  onOpenProject: (targetTab?: AppTab) => void;
}

const SERVICES: {
  tab: AppTab;
  title: string;
  detail: string;
  icon: string;
}[] = [
  {
    tab: "skrining",
    title: "Skrining Gejala",
    detail: "Catat keluhan dan lihat triase awal.",
    icon: "assignment_turned_in",
  },
  {
    tab: "lab-detail",
    title: "Hasil Lab",
    detail: "Baca parameter dan riwayat pemeriksaan.",
    icon: "vital_signs",
  },
  {
    tab: "health-brief",
    title: "Health Brief",
    detail: "Susun ringkasan yang siap dibawa.",
    icon: "summarize",
  },
  {
    tab: "jadwal",
    title: "Jadwal & Pelacak",
    detail: "Atur obat, kontrol, dan tindak lanjut.",
    icon: "calendar_month",
  },
];

const WORKFLOW = [
  {
    tab: "skrining" as AppTab,
    title: "Kumpulkan konteks",
    detail: "Isi keluhan, tanda tubuh, dan riwayat yang relevan.",
    action: "Coba Skrining",
  },
  {
    tab: "lab-detail" as AppTab,
    title: "Tinjau hasil",
    detail: "Pahami parameter lab dan nilai yang perlu ditinjau.",
    action: "Lihat Hasil Lab",
  },
  {
    tab: "health-brief" as AppTab,
    title: "Susun ringkasan",
    detail: "Gabungkan kronologi, gejala, obat, dan pertanyaan.",
    action: "Buka Health Brief",
  },
  {
    tab: "jadwal" as AppTab,
    title: "Atur tindak lanjut",
    detail: "Simpan jadwal kontrol, obat, dan evaluasi lanjutan.",
    action: "Lihat Jadwal",
  },
];

export const PrototypePage: React.FC<PrototypePageProps> = ({ onOpenProject }) => {
  return (
    <div className="flex flex-col gap-10 lg:gap-14 pb-10">
      <section className="relative overflow-hidden rounded-2xl border border-primary-fixed/70 bg-primary-fixed/35 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-28 h-72 w-72 rounded-full border-[32px] border-primary-fixed/35"
        />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col gap-5 lg:col-span-7">
            <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-[-0.04em] text-on-surface sm:text-5xl lg:text-[3.6rem]">
              Persiapan Konsultasi Medis Lebih Tenang dan Terstruktur
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-on-surface-variant sm:text-lg">
              Susun keluhan, pahami hasil lab, dan siapkan pertanyaan penting sebelum bertemu tenaga kesehatan.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenProject("ai-workspace")}
                className="min-h-12 px-5 rounded-xl bg-primary text-on-primary text-sm font-semibold flex items-center gap-2"
              >
                <span>Buka Workspace</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenProject("health-brief")}
                className="min-h-12 px-5 rounded-xl border border-outline-variant/50 bg-surface-container-lowest text-on-surface text-sm font-semibold flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">summarize</span>
                <span>Lihat Health Brief</span>
              </button>
            </div>
          </div>

          <div className="relative hidden min-h-[280px] sm:block lg:col-span-5">
            <div className="absolute left-1 top-12 w-[72%] rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <img
                  src={ASSETS.amandaAvatar}
                  alt=""
                  width="48"
                  height="48"
                  className="h-12 w-12 rounded-full object-cover"
                />
                <div>
                  <div className="text-sm font-bold text-on-surface">Profil Pengguna</div>
                  <div className="text-xs text-on-surface-variant">Ringkasan konsultasi</div>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-surface-container-low p-3">
                  <div className="text-xs text-on-surface-variant">Keluhan utama</div>
                  <div className="mt-1 text-sm font-semibold text-on-surface">Nyeri kepala</div>
                </div>
                <div className="rounded-lg bg-surface-container-low p-3">
                  <div className="text-xs text-on-surface-variant">Lab ditinjau</div>
                  <div className="mt-1 text-sm font-semibold text-error">Leukosit tinggi</div>
                </div>
              </div>
            </div>
            <div className="absolute bottom-2 right-0 w-[58%] rounded-2xl border border-outline-variant/40 bg-surface-container-lowest p-3 shadow-sm">
              <div className="flex items-center gap-2.5">
                <img
                  src={ASSETS.doctorNadiaAvatar}
                  alt=""
                  width="40"
                  height="40"
                  className="h-10 w-10 rounded-full object-cover"
                />
                <div>
                  <div className="text-xs font-bold text-on-surface">Dr. Nadia Farina</div>
                  <div className="text-[11px] text-on-surface-variant">Spesialis Saraf</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="layanan" className="flex flex-col gap-5">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
            Layanan MedAI
          </h2>
          <button
            type="button"
            onClick={() => onOpenProject("ai-workspace")}
            className="hidden min-h-11 items-center gap-1 text-sm font-semibold text-primary sm:flex"
          >
            <span>Lihat semua</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => onOpenProject(item.tab)}
              className="min-h-[190px] rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 text-left flex flex-col justify-between hover:border-primary/40 hover:bg-surface-container-low/40 transition-colors"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-fixed/50 text-primary">
                <span className="material-symbols-outlined text-[22px]">{item.icon}</span>
              </span>
              <span>
                <span className="block font-display text-lg font-bold text-on-surface">{item.title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-on-surface-variant">{item.detail}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section id="cara-kerja" className="flex flex-col gap-5">
        <h2 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
          Cara Kerja MedAI
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW.map((item, index) => (
            <article
              key={item.title}
              className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 flex flex-col gap-4"
            >
              <div className="text-sm font-bold text-primary tabular-nums">Langkah {index + 1}</div>
              <h3 className="font-display text-lg font-bold text-on-surface">{item.title}</h3>
              <p className="text-sm leading-relaxed text-on-surface-variant">{item.detail}</p>
              <button
                type="button"
                onClick={() => onOpenProject(item.tab)}
                className="mt-auto min-h-11 rounded-lg bg-surface-container-low px-3 text-sm font-semibold text-primary flex items-center justify-between"
              >
                <span>{item.action}</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            </article>
          ))}
        </div>
      </section>

      <section
        id="tentang"
        className="rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6"
      >
        <div className="max-w-3xl">
          <h2 className="font-display text-2xl font-bold text-on-surface sm:text-3xl">
            Pendamping Persiapan Konsultasi
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-on-surface-variant sm:text-base">
            MedAI membantu menyusun informasi kesehatan secara terstruktur. Hasil skrining dan ringkasan bukan pengganti diagnosis, resep, atau keputusan tenaga kesehatan berlisensi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenProject("ai-workspace")}
          className="min-h-12 px-5 rounded-xl bg-primary text-on-primary text-sm font-semibold flex items-center gap-2 shrink-0"
        >
          <span>Buka Workspace</span>
          <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
        </button>
      </section>
    </div>
  );
};
