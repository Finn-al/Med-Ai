import React, { useState } from "react";

import { INITIAL_TRIAGE_PREVIEWS } from "../data/initialData";
import type {
  LabReport,
  PersonalHealthBriefState,
  TriagePreview,
} from "../types/medai";
import { downloadTextFile, postApiJson } from "../utils/healthBriefMarkdown";

interface DashboardViewProps {
  labReports: LabReport[];
  hydrationLiters: number;
  onAddHydration: () => void;
  medReminderTaken: boolean;
  onToggleMedReminder: () => void;
  onOpenUploadModal: () => void;
  onOpenLabDetail: (labId: string) => void;
  onStartConsultationWithPrompt: (promptText: string) => void;
  healthBrief: PersonalHealthBriefState;
  onToggleConsultationMode: () => void;
  onOpenHealthBrief: () => void;
  onCopyBrief: () => void;
  onDownloadBriefMd: () => void;
  onNotify: (msg: string) => void;
}

const SPECIALTY_TOPICS = [
  { id: "Semua Topik", label: "Semua Topik", icon: "check" },
  { id: "Penyakit Dalam", label: "Penyakit Dalam", icon: "medical_services" },
  { id: "Kardiologi", label: "Jantung", icon: "favorite" },
  { id: "Gizi", label: "Gizi", icon: "nutrition" },
  { id: "Tidur", label: "Tidur", icon: "bedtime" },
  { id: "Neurologi", label: "Saraf", icon: "neurology" },
];

const QUICK_SYMPTOM_CHIPS = [
  { label: "Nyeri dada tumpul", topic: "Kardiologi" },
  { label: "Nyeri kepala berdenyut (3 hari)", topic: "Neurologi" },
  { label: "Perut kembung setelah makan", topic: "Gizi" },
  { label: "Flu & demam 38,2°C", topic: "Penyakit Dalam" },
  { label: "Sulit tidur & lemas pagi", topic: "Tidur" },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  labReports,
  hydrationLiters,
  onAddHydration,
  medReminderTaken,
  onToggleMedReminder,
  onOpenUploadModal,
  onOpenLabDetail,
  onStartConsultationWithPrompt,
  healthBrief,
  onToggleConsultationMode,
  onOpenHealthBrief,
  onCopyBrief,
  onDownloadBriefMd,
  onNotify,
}) => {
  const [selectedTopic, setSelectedTopic] = useState("Semua Topik");
  const [selectedSymptom, setSelectedSymptom] = useState("Nyeri kepala berdenyut (3 hari)");
  const [triagePreview, setTriagePreview] = useState<TriagePreview>(
    INITIAL_TRIAGE_PREVIEWS["Nyeri kepala berdenyut (3 hari)"]
  );
  const [isLoadingTriage, setIsLoadingTriage] = useState(false);
  const [showAllLabs, setShowAllLabs] = useState(false);

  const hydrationPct = Math.min(100, Math.round((hydrationLiters / 2.5) * 100));

  const handleSelectSymptom = async (symptom: string) => {
    setSelectedSymptom(symptom);
    if (INITIAL_TRIAGE_PREVIEWS[symptom]) {
      setTriagePreview(INITIAL_TRIAGE_PREVIEWS[symptom]);
    }
    setIsLoadingTriage(true);
    try {
      const data = await postApiJson<Partial<TriagePreview>>(
        "/api/ai/triage-preview",
        { symptom, specialty: selectedTopic },
        "Gagal memperbarui pratinjau triase."
      );
      if (data.title && Array.isArray(data.steps)) {
        setTriagePreview(data as TriagePreview);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal terhubung ke layanan.";
      onNotify(msg);
    } finally {
      setIsLoadingTriage(false);
    }
  };

  const handleDownloadLab = (report: LabReport) => {
    const content = [
      `MEDAI WORKSPACE: RINGKASAN HASIL LAB`,
      `Kode Uji: ${report.testCode}`,
      `Judul: ${report.title}`,
      `Klinik: ${report.clinicName}`,
      `Tanggal: ${report.testDate}`,
      `Status: ${report.statusHeadline}`,
      ``,
      `RINGKASAN KLINIS:`,
      report.summaryText,
      ``,
      `BIOMARKER:`,
      ...report.biomarkers.map(
        (b) => `- ${b.name}: ${b.value} ${b.unit} (Rujukan: ${b.referenceRange}) [${b.statusLabel}]`
      ),
    ].join("\n");

    downloadTextFile(`${report.fileName.replace(/\.[^/.]+$/, "")}_ringkasan.txt`, content);
    onNotify(`Mengunduh ringkasan ${report.fileName}`);
  };

  const visibleLabs = showAllLabs ? labReports : labReports.slice(0, 1);
  const filteredSymptomChips =
    selectedTopic === "Semua Topik"
      ? QUICK_SYMPTOM_CHIPS
      : QUICK_SYMPTOM_CHIPS.filter((item) => item.topic === selectedTopic);

  const handleSelectTopic = (topicId: string) => {
    setSelectedTopic(topicId);
    if (topicId !== "Semua Topik") {
      const firstMatch = QUICK_SYMPTOM_CHIPS.find((c) => c.topic === topicId);
      if (firstMatch && firstMatch.label !== selectedSymptom) {
        handleSelectSymptom(firstMatch.label);
      }
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary">Sabtu, 12 Desember 2026</p>
          <h1 className="mt-1 font-display text-[1.75rem] sm:text-[2rem] font-bold tracking-tight text-on-surface">
            Ringkasan hari ini
          </h1>
        </div>
        <button
          type="button"
          onClick={onOpenUploadModal}
          className="min-h-[44px] self-start sm:self-auto px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">document_scanner</span>
          Unggah hasil lab
        </button>
      </div>

      {/* Desktop 12-Col / Mobile Stack Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Main Column (7 cols on desktop) */}
        <div className="lg:col-span-7 min-w-0 flex flex-col gap-6">
          <section className="rounded-xl border border-outline-variant/30 bg-surface-container-lowest px-4 py-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-5">
              <div>
                <span className="text-xs font-semibold text-on-surface-variant">Hasil lab tersimpan</span>
                <div className="mt-1 font-display text-2xl font-bold text-on-surface tabular-nums">
                  {labReports.length}
                </div>
              </div>
              <div>
                <span className="text-xs font-semibold text-on-surface-variant">Perlu ditinjau</span>
                <div className="mt-1 font-display text-2xl font-bold text-error tabular-nums">
                  {labReports.filter((report) => report.overallStatus !== "normal").length}
                </div>
              </div>
              <div>
                <span className="text-xs font-semibold text-on-surface-variant">Pertanyaan brief</span>
                <div className="mt-1 font-display text-2xl font-bold text-on-surface tabular-nums">
                  {healthBrief.questions.length}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-on-surface-variant">Hidrasi hari ini</span>
                  <button
                    type="button"
                    onClick={onAddHydration}
                    className="min-h-[44px] text-xs font-semibold text-primary"
                  >
                    +250 ml
                  </button>
                </div>
                <div className="font-display text-2xl font-bold text-on-surface tabular-nums">
                  {hydrationLiters.toFixed(1)} L
                </div>
              </div>
            </div>
          </section>

          {/* Workspace Tinjauan Gejala */}
          <section className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/25 flex flex-col gap-4">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-primary">Tinjauan awal</p>
                <h2 className="mt-0.5 font-display text-lg font-bold text-on-surface">
                  Pilih keluhan
                </h2>
              </div>
              <span className="text-xs text-on-surface-variant">Bukan diagnosis</span>
            </div>

            {/* Quick Action Prompt Chips */}
            <div className="flex flex-col gap-2">
              <span className="text-xs text-on-surface-variant font-medium">
                Pilih keluhan
              </span>
              <div className="flex w-full max-w-full gap-2 overflow-x-auto no-scrollbar py-0.5">
                {filteredSymptomChips.map((item) => {
                  const isActive = selectedSymptom === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => handleSelectSymptom(item.label)}
                      className={`px-3 py-2 rounded-lg text-xs font-medium shrink-0 whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                        isActive
                          ? "bg-primary text-on-primary shadow-xs"
                          : "bg-surface-container-low hover:bg-surface-container text-on-surface"
                      }`}
                    >
                      <span
                        className={`material-symbols-outlined text-[14px] ${
                          isActive ? "text-on-primary" : "text-primary"
                        }`}
                      >
                        {isActive ? "check" : "add"}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Structured Diagnostic Preview */}
            <div className="rounded-xl border-y border-outline-variant/30 py-4 flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-tertiary flex items-center gap-1 font-semibold">
                    <span className="material-symbols-outlined text-[15px]">ecg_heart</span>
                    <span>Pratinjau Triage Klinis</span>
                  </span>
                  <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-900/40 px-2.5 py-0.5 rounded-md">
                    {isLoadingTriage ? "Memperbarui..." : triagePreview.urgency}
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  {triagePreview.title}
                </h2>
              </div>

              <div className="py-3 border-y border-outline-variant/20 flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant font-medium">
                  Alasan Singkat
                </span>
                <p className="text-sm text-on-surface leading-relaxed">{triagePreview.rationale}</p>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-on-surface-variant font-semibold">
                  Langkah Awal
                </span>
                <ul className="flex flex-col gap-1.5 text-sm text-on-surface">
                  {triagePreview.steps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-primary text-[16px] mt-0.5 shrink-0">
                        check_circle
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onStartConsultationWithPrompt(selectedSymptom)}
                className="w-full mt-1 bg-primary hover:bg-primary-container text-on-primary py-3 px-4 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.99]"
              >
                <span className="material-symbols-outlined text-[18px]">forum</span>
                <span>Bawa ke Konsultasi</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column (5 cols on desktop) */}
        <div className="lg:col-span-5 min-w-0 flex flex-col gap-6">
          {/* Personal Health Brief Summary Panel */}
          <section className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <span className="material-symbols-outlined text-[17px]">summarize</span>
                  <span>Personal Health Brief</span>
                </div>
                <h3 className="font-display text-base font-bold text-on-surface mt-0.5">
                  Ringkasan Siap Konsultasi
                </h3>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={healthBrief.consultationMode}
                onClick={onToggleConsultationMode}
                className={`ml-auto px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors ${
                  healthBrief.consultationMode
                    ? "bg-primary text-on-primary border-primary"
                    : "bg-surface-container-low text-on-surface border-outline-variant/30 hover:bg-surface-container"
                }`}
              >
                <span className="material-symbols-outlined text-[14px]">checklist</span>
                <span>Mode Konsultasi</span>
              </button>
            </div>

            <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-2">
              <strong className="text-on-surface font-semibold">Keluhan:</strong>{" "}
              {healthBrief.mainComplaint}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-surface-container-low/80 px-3 py-2 rounded-lg tabular-nums">
              <span className="text-on-surface-variant">
                {healthBrief.questions.length} Pertanyaan Prioritas ·{" "}
                {healthBrief.questions.filter((q) => q.checked).length} Terbahas
              </span>
              <button
                type="button"
                onClick={onOpenHealthBrief}
                className="text-primary font-semibold hover:underline flex items-center gap-0.5 shrink-0"
              >
                <span>Buka Panel</span>
                <span className="material-symbols-outlined text-[15px]">chevron_right</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onCopyBrief}
                className="py-2 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[15px] text-primary">
                  content_copy
                </span>
                <span>Salin Brief</span>
              </button>
              <button
                type="button"
                onClick={onDownloadBriefMd}
                className="py-2 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-outlined text-[15px] text-tertiary">
                  download
                </span>
                <span>Unduh .md</span>
              </button>
            </div>

            <p className="text-xs text-on-surface-variant leading-snug pt-1 border-t border-outline-variant/20">
              Membantu persiapan konsultasi &amp; catatan personal, bukan pengganti diagnosis dokter.
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="font-display text-lg font-bold text-on-surface">
              Tindak lanjut
            </h3>

            {labReports.some((report) => report.overallStatus !== "normal") ? (
              <button
                type="button"
                onClick={() => onOpenLabDetail(
                  labReports.find((report) => report.overallStatus !== "normal")?.id ??
                    labReports[0]?.id
                )}
                className="w-full text-left p-4 rounded-lg border border-error/25 bg-error-container/30 flex items-start gap-3"
              >
                <span className="material-symbols-outlined text-error text-[20px]">error</span>
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-on-surface block">
                    Ada hasil lab yang perlu ditinjau
                  </span>
                  <span className="mt-1 text-xs text-on-surface-variant block">
                    Buka ringkasan lab dan catat pertanyaan untuk tenaga kesehatan.
                  </span>
                </div>
              </button>
            ) : (
              <div className="p-4 rounded-lg border border-outline-variant/30 text-sm text-on-surface-variant">
                Belum ada hasil lab yang ditandai perlu ditinjau.
              </div>
            )}

            <div className="p-4 rounded-lg border border-outline-variant/30 flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-[20px]">medication</span>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold text-on-surface block">
                  Pengingat obat harian
                </span>
                <span className="text-xs text-on-surface-variant">
                  {medReminderTaken ? "Sudah ditandai diminum" : "Belum ditandai diminum"}
                </span>
              </div>
              <button
                type="button"
                aria-label={medReminderTaken ? "Batalkan status obat diminum" : "Tandai obat diminum"}
                onClick={onToggleMedReminder}
                className={`min-w-11 min-h-11 rounded-lg flex items-center justify-center ${
                  medReminderTaken
                    ? "bg-primary text-on-primary"
                    : "border border-outline-variant/40 bg-surface-container-low text-primary"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">done</span>
              </button>
            </div>
          </section>

          {/* Riwayat Hasil Lab & Biomarker Section */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  vital_signs
                </span>
                <h3 className="font-display text-lg font-semibold text-on-surface truncate">
                  Riwayat Hasil Lab &amp; Biomarker
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAllLabs((v) => !v)}
                className="text-xs text-primary font-semibold hover:underline flex items-center gap-0.5 shrink-0 whitespace-nowrap"
              >
                <span>
                  {showAllLabs ? "Tampilkan Ringkas" : `Lihat Semua (${labReports.length})`}
                </span>
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </button>
            </div>

            {/* Upload Lab CTA Box */}
            <button
              type="button"
              onClick={onOpenUploadModal}
              className="bg-surface-container-lowest border-2 border-dashed border-primary/40 hover:border-primary p-4 rounded-xl shadow-xs transition-all hover:bg-surface-container-low/50 group cursor-pointer flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-primary-fixed/40 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <span className="material-symbols-outlined text-[24px]">upload_file</span>
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">
                      Unggah Hasil Lab Baru
                    </span>
                    <span className="text-xs font-semibold text-primary">Terbaca Otomatis</span>
                  </div>
                  <p className="text-xs text-on-surface-variant truncate">
                    Klik untuk unggah PDF / Foto hasil lab &amp; resep dokter
                  </p>
                </div>
              </div>
              <span className="shrink-0 bg-primary text-on-primary group-hover:bg-primary-container px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs whitespace-nowrap">
                <span className="material-symbols-outlined text-[16px]">add</span>
                <span>Upload Lab</span>
              </span>
            </button>

            {/* Lab Report Cards */}
            {visibleLabs.map((report) => {
              const isAbnormal = report.overallStatus === "abnormal";
              const keyBiomarkers = report.biomarkers.slice(0, 2);

              return (
                <div
                  key={report.id}
                  className="bg-surface-container-lowest p-4 rounded-xl shadow-xs border border-outline-variant/25 flex flex-col gap-3.5"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                          isAbnormal
                            ? "bg-error-container text-on-error-container"
                            : "bg-surface-container-low text-primary"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[22px]">
                          {isAbnormal ? "clinical_notes" : "picture_as_pdf"}
                        </span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-semibold text-on-surface truncate">
                          {report.fileName}
                        </span>
                        <span className="text-xs text-on-surface-variant truncate tabular-nums">
                          {report.testDate} · {report.clinicName}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                        isAbnormal
                          ? "text-error"
                          : "text-primary"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        {isAbnormal ? "warning" : "verified"}
                      </span>
                      <span>{isAbnormal ? "Perhatian Medis" : "Terverifikasi Pengguna"}</span>
                    </span>
                  </div>

                  {/* Biomarker Mini Grid */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {keyBiomarkers.map((bio) => (
                      <div
                        key={bio.id}
                        className="bg-surface-container-low/75 rounded-lg p-3 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs text-on-surface-variant font-medium truncate">
                            {bio.name}
                          </span>
                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              bio.status === "abnormal"
                                ? "text-error"
                                : bio.status === "watch"
                                ? "text-amber-700 dark:text-amber-300"
                                : "text-primary"
                            }`}
                          >
                            {bio.status === "abnormal"
                              ? "Tinggi"
                              : bio.status === "watch"
                              ? "Pantau"
                              : "Normal"}
                          </span>
                        </div>
                        <div className="my-1.5 flex items-baseline gap-1 tabular-nums">
                          <span
                            className={`font-display text-xl font-bold ${
                              bio.status === "abnormal" ? "text-error" : "text-on-surface"
                            }`}
                          >
                            {bio.value}
                          </span>
                          <span className="text-xs text-on-surface-variant">{bio.unit}</span>
                        </div>
                        <span className="text-xs text-on-surface-variant tabular-nums">
                          Ref: {bio.referenceRange}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Ringkasan Klinis */}
                  <div
                    className={`p-3 rounded-lg flex items-start gap-2 ${
                      isAbnormal ? "bg-error-container/30" : "bg-primary-fixed/25"
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] mt-0.5 shrink-0 ${
                        isAbnormal ? "text-error" : "text-primary"
                      }`}
                    >
                      psychology
                    </span>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      <strong
                        className={`font-semibold ${isAbnormal ? "text-error" : "text-primary"}`}
                      >
                        Ringkasan:
                      </strong>{" "}
                      {report.summaryText}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenLabDetail(report.id)}
                      className="flex-1 bg-surface-container hover:bg-surface-container-high text-primary text-xs py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-colors font-semibold whitespace-nowrap"
                    >
                      <span className="material-symbols-outlined text-[18px]">analytics</span>
                      <span>Detail Analisis Lab</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Unduh ${report.fileName}`}
                      onClick={() => handleDownloadLab(report)}
                      className="w-10 h-10 rounded-lg bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
                    >
                      <span className="material-symbols-outlined text-[18px]">download</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
