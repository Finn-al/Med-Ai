import React, { useState } from "react";

import type { LabReport } from "../types/medai";
import { copyTextToClipboard, downloadTextFile } from "../utils/healthBriefMarkdown";

interface LabDetailViewProps {
  reports: LabReport[];
  selectedReportId: string;
  onSelectReport: (id: string) => void;
  onBack: () => void;
  onConsultFinding: (report: LabReport) => void;
  onScheduleSpecialist: (doctorName: string, specialty: string) => void;
  onSaveToRecords: (report: LabReport) => void;
  onOpenUploadModal: () => void;
  onNotify: (msg: string) => void;
}

export const LabDetailView: React.FC<LabDetailViewProps> = ({
  reports,
  selectedReportId,
  onSelectReport,
  onBack,
  onConsultFinding,
  onScheduleSpecialist,
  onSaveToRecords,
  onOpenUploadModal,
  onNotify,
}) => {
  const report = reports.find((r) => r.id === selectedReportId) ?? reports[0];
  const biomarkers = report?.biomarkers ?? [];
  const recommendations = report?.recommendations ?? [];
  const hasAbnormalOrWatch = biomarkers.some((b) => b.status !== "normal");
  const [filter, setFilter] = useState<"all" | "abnormal" | "watch" | "normal">(
    hasAbnormalOrWatch ? "abnormal" : "all"
  );
  const [savedRecord, setSavedRecord] = useState(false);

  const abnormalCount = biomarkers.filter((b) => b.status === "abnormal").length;
  const watchCount = biomarkers.filter((b) => b.status === "watch").length;
  const normalCount = biomarkers.filter((b) => b.status === "normal").length;

  const filteredBiomarkers = biomarkers.filter((b) =>
    filter === "all" ? true : b.status === filter
  );

  const handleDownload = () => {
    if (!report) return;
    const content = [
      `MEDAI LAPORAN HASIL LAB`,
      `ID Uji: ${report.testCode}`,
      `Judul: ${report.title}`,
      `Klinik: ${report.clinicName} · ${report.testDate}`,
      `Status: ${report.statusHeadline}`,
      ``,
      `RINGKASAN KLINIS:`,
      report.summaryText,
      ``,
      `RINCIAN BIOMARKER:`,
      ...biomarkers.map(
        (b) => `- ${b.name}: ${b.value} ${b.unit} (Rujukan: ${b.referenceRange}) -> ${b.statusLabel}`
      ),
      ``,
      `REKOMENDASI TINDAK LANJUT:`,
      ...recommendations.map((r, i) => `${i + 1}. ${r.title}: ${r.description}`),
    ].join("\n");

    downloadTextFile(`${report.testCode.replace("#", "")}_MedAI_Lab.txt`, content);
    onNotify("Berkas hasil analisis lab tervalidasi berhasil diunduh");
  };

  if (!report) {
    return (
      <div className="max-w-3xl mx-auto w-full pb-8">
        <button
          type="button"
          aria-label="Kembali"
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-surface-container-lowest border border-outline-variant/25 flex items-center justify-center text-on-surface"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
        </button>
        <section className="mt-5 rounded-xl border border-outline-variant/30 bg-surface-container-lowest p-6 text-center">
          <span className="material-symbols-outlined text-4xl text-primary">description</span>
          <h1 className="mt-3 font-display text-xl font-bold text-on-surface">
            Belum ada hasil lab
          </h1>
          <p className="mt-2 text-sm text-on-surface-variant">
            Unggah hasil lab atau resep untuk mulai melihat analisis biomarker.
          </p>
          <button
            type="button"
            onClick={onOpenUploadModal}
            className="mt-5 min-h-11 px-4 rounded-lg bg-primary text-on-primary text-sm font-semibold"
          >
            Unggah hasil lab
          </button>
        </section>
      </div>
    );
  }

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Hasil Lab MedAI: ${report.title}`,
          text: `${report.title} (${report.clinicName}): ${report.statusHeadline}`,
        });
        return;
      } catch {
        // Fallback to clipboard when native share is dismissed or unavailable
      }
    }
    const ok = await copyTextToClipboard(
      `MedAI Lab ${report.testCode}: ${report.title}. ${report.statusHeadline}`
    );
    onNotify(
      ok ? "Ringkasan hasil lab disalin ke papan klip" : "Gagal menyalin ringkasan hasil lab"
    );
  };

  const isAbnormalReport = report.overallStatus === "abnormal";

  return (
    <div className="flex flex-col gap-5 max-w-5xl mx-auto w-full pb-8">
      {/* Top Context Navigation */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Kembali"
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-surface-container-lowest border border-outline-variant/25 hover:bg-surface-container-low flex items-center justify-center text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold text-on-surface tracking-tight">
              Hasil Analisis Lab
            </h1>
            <p className="text-xs text-on-surface-variant tabular-nums">
              ID Uji: {report.testCode} · {report.clinicName}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenUploadModal}
            className="px-3 py-2 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary text-xs font-semibold flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">upload_file</span>
            <span>Scan Baru</span>
          </button>
          <button
            type="button"
            aria-label="Unduh Laporan"
            onClick={handleDownload}
            className="w-10 h-10 rounded-full bg-surface-container-lowest border border-outline-variant/25 hover:bg-surface-container-low flex items-center justify-center text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">download</span>
          </button>
          <button
            type="button"
            aria-label="Bagikan Hasil"
            onClick={handleShare}
            className="w-10 h-10 rounded-full bg-surface-container-lowest border border-outline-variant/25 hover:bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">share</span>
          </button>
        </div>
      </div>

      {/* Report Switcher Strip */}
      {reports.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {reports.map((r) => {
            const active = r.id === report.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onSelectReport(r.id);
                  setFilter(r.biomarkers.some((b) => b.status !== "normal") ? "abnormal" : "all");
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-2 border ${
                  active
                    ? "bg-primary text-on-primary border-primary shadow-xs"
                    : "bg-surface-container-lowest text-on-surface-variant border-outline-variant/25 hover:bg-surface-container-low"
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {r.overallStatus === "abnormal" ? "warning" : "verified"}
                </span>
                <span>{r.title}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Status Header & Clinical Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Status Header Card */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/25 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span
                className={`text-xs font-bold uppercase tracking-wide ${
                  isAbnormalReport ? "text-error" : "text-primary"
                }`}
              >
                {report.statusHeadline}
              </span>
              <h2 className="font-display text-lg font-bold text-on-surface">{report.title}</h2>
              <p className="text-xs text-on-surface-variant flex items-center gap-1 tabular-nums">
                <span className="material-symbols-outlined text-[15px] text-secondary">
                  local_hospital
                </span>
                <span>
                  {report.clinicName} · {report.testDate}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-outline-variant/20 text-xs">
            <span className="inline-flex items-center gap-1 text-tertiary font-semibold">
              <span className="material-symbols-outlined text-[15px]">verified</span>
              <span>{report.accuracy}</span>
            </span>
            <span
              className={`font-semibold ${
                isAbnormalReport ? "text-error" : "text-primary"
              }`}
            >
              {abnormalCount > 0 ? `${abnormalCount} Nilai Abnormal` : report.insightBadge}
            </span>
          </div>
        </div>

        {/* Clinical Summary & Triage Card */}
        <div
          className={`lg:col-span-7 rounded-xl p-5 border flex flex-col justify-between gap-3 ${
            isAbnormalReport
              ? "bg-error-container/25 border-error/25"
              : "bg-primary/5 border-primary/20"
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isAbnormalReport
                  ? "bg-error text-on-error"
                  : "bg-primary text-on-primary"
              }`}
            >
              <span className="material-symbols-outlined text-[22px]">
                {isAbnormalReport ? "clinical_notes" : "neurology"}
              </span>
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-display text-base font-bold text-on-surface">
                  {report.summaryTitle}
                </h3>
                {report.triagePriority && (
                  <span className="text-xs font-semibold text-error">
                    {report.triagePriority}
                  </span>
                )}
              </div>
              <p className="text-sm text-on-surface leading-relaxed">{report.summaryText}</p>
            </div>
          </div>

          {report.triageTimeframe && (
            <div className="bg-surface-container-lowest/90 rounded-lg p-3 flex items-center justify-between gap-2 border border-outline-variant/20">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-error text-[20px]">timelapse</span>
                <div>
                  <span className="text-xs font-bold text-on-surface block">
                    Rekomendasi Waktu Triage
                  </span>
                  <span className="text-xs text-on-surface-variant">{report.triageTimeframe}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onConsultFinding(report)}
                className="px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold hover:bg-surface-container-high transition-colors shrink-0"
              >
                Tinjau pertanyaan
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Content Split: Biomarkers (7 cols) | Recommendations & Actions (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Biomarker Breakdown */}
        <section className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold text-on-surface">Rincian Biomarker</h3>
              <p className="text-xs text-on-surface-variant">{report.panelName}</p>
            </div>
            <span className="text-xs text-on-surface-variant font-medium tabular-nums">
              {report.biomarkers.length} Parameter Diuji
            </span>
          </div>

          {/* Filter Segmented Controls */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: "all" as const, label: `Semua (${report.biomarkers.length})` },
              { id: "abnormal" as const, label: `Abnormal (${abnormalCount})` },
              { id: "watch" as const, label: `Perlu Pantau (${watchCount})` },
              { id: "normal" as const, label: `Normal (${normalCount})` },
            ].map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? tab.id === "abnormal" && abnormalCount > 0
                        ? "bg-error text-on-error"
                        : "bg-primary text-on-primary"
                      : "bg-surface-container-lowest border border-outline-variant/25 text-on-surface hover:bg-surface-container-low"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Biomarker List */}
          <div className="flex flex-col gap-3">
            {filteredBiomarkers.length === 0 ? (
              <div className="py-8 px-4 text-center flex flex-col items-center justify-center bg-surface-container-lowest rounded-xl border border-outline-variant/25 gap-2">
                <div className="w-11 h-11 rounded-full bg-surface-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[24px]">check_circle</span>
                </div>
                <span className="text-sm font-bold text-on-surface">
                  Tidak Ada Parameter{" "}
                  {filter === "watch"
                    ? "Perlu Dipantau"
                    : filter === "abnormal"
                    ? "Abnormal"
                    : "Normal"}
                </span>
                <p className="text-xs text-on-surface-variant max-w-xs">
                  Indikator hematologi lain berada di kategori berbeda. Pilih tab &ldquo;Semua&rdquo;
                  untuk melihat seluruh parameter.
                </p>
              </div>
            ) : (
              filteredBiomarkers.map((bio) => {
                const isAbn = bio.status === "abnormal";
                const isWatch = bio.status === "watch";
                return (
                  <div
                    key={bio.id}
                    className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 shadow-xs flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-display text-base font-bold text-on-surface">
                            {bio.name}
                          </span>
                          <span
                            className={`material-symbols-outlined text-[17px] ${
                              isAbn
                                ? "text-error"
                                : isWatch
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-primary"
                            }`}
                          >
                            {isAbn
                              ? "trending_up"
                              : isWatch
                              ? "north_east"
                              : "check_circle"}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant mt-0.5">{bio.subtitle}</p>
                      </div>

                      <div className="text-right tabular-nums">
                        <div className="flex items-baseline justify-end gap-1">
                          <span
                            className={`font-display text-xl font-bold ${
                              isAbn ? "text-error" : "text-primary"
                            }`}
                          >
                            {bio.value}
                          </span>
                          <span className="text-xs text-on-surface-variant">{bio.unit}</span>
                        </div>
                        <span
                          className={`text-[11px] font-semibold ${
                            isAbn
                              ? "text-error"
                              : isWatch
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-primary"
                          }`}
                        >
                          {bio.statusLabel}
                        </span>
                      </div>
                    </div>

                    {/* Visual Horizontal Range Gauge Bar */}
                    <div className="space-y-1.5">
                      <div className="relative h-2.5 w-full rounded-full bg-surface-container flex overflow-visible">
                        <div className="w-1/4 h-full bg-surface-container-high rounded-l-full" />
                        <div className="w-2/4 h-full bg-primary/25" />
                        <div
                          className={`w-1/4 h-full rounded-r-full ${
                            isAbn ? "bg-error/30" : "bg-surface-container-high"
                          }`}
                        />
                        <div
                          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full shadow-sm border-2 border-surface-container-lowest ${
                            isAbn
                              ? "bg-error"
                              : isWatch
                              ? "bg-amber-500"
                              : "bg-primary"
                          }`}
                          style={{ left: `${Math.min(95, Math.max(5, bio.indicatorPercent))}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-on-surface-variant tabular-nums">
                        <span>
                          {bio.zoneLabels ? bio.zoneLabels[0] : "Batas Bawah"}
                        </span>
                        <span className="text-primary font-semibold">
                          {bio.zoneLabels ? bio.zoneLabels[1] : `Ref: ${bio.referenceRange}`}
                        </span>
                        <span>
                          {bio.zoneLabels ? bio.zoneLabels[2] : "Batas Atas"}
                        </span>
                      </div>
                    </div>

                    {bio.indication && (
                      <div className="bg-error-container/25 rounded-lg p-2.5 flex items-start gap-2 text-xs text-on-surface-variant">
                        <span className="material-symbols-outlined text-error text-[16px] shrink-0 mt-0.5">
                          info
                        </span>
                        <p>
                          <strong className="text-on-surface">Indikasi:</strong> {bio.indication}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Recommendations, Prescriptions & CTAs */}
        <section className="lg:col-span-5 flex flex-col gap-4">
          {/* Attached Prescriptions if present */}
          {report.prescriptions && report.prescriptions.length > 0 && (
            <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  prescriptions
                </span>
                <h3 className="font-display text-base font-bold text-on-surface">
                  Resep Obat Terlampir
                </h3>
              </div>
              <div className="space-y-2">
                {report.prescriptions.map((rx, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-lg bg-surface-container-low flex items-center justify-between gap-2"
                  >
                    <div>
                      <span className="text-xs font-semibold text-on-surface block">
                        {rx.name}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">{rx.dosage}</span>
                    </div>
                    <span className="text-[11px] font-medium text-primary shrink-0">
                      {rx.category}
                    </span>
                  </div>
                ))}
              </div>
              {report.drugInteractionWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong className="block mb-0.5">Peringatan Interaksi Obat:</strong>
                  {report.drugInteractionWarning}
                </div>
              )}
            </div>
          )}

          {/* Medical Recommendations */}
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 shadow-xs flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary-fixed/40 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">fact_check</span>
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-on-surface">
                  {isAbnormalReport                   ? "Langkah Tindak Lanjut" : "Rekomendasi Medis"}
                </h3>
                <p className="text-xs text-on-surface-variant">
                  3 Langkah pencegahan &amp; tata laksana mandiri
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {report.recommendations.map((rec, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-xl bg-surface-container-low"
                >
                  <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {i + 1}
                  </span>
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold text-on-surface">{rec.title}</h4>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {rec.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 flex items-start gap-2 text-on-surface-variant border-t border-outline-variant/20">
              <span className="material-symbols-outlined text-[16px] text-secondary shrink-0 mt-0.5">
                shield
              </span>
              <p className="text-[11px] leading-snug">
                <strong>Pemberitahuan Medis Resmi:</strong> Hasil analisis MedAI merupakan alat
                bantu skrining awal berbasis standar klinis dan bukan diagnosis definitif pengganti
                dokter.
              </p>
            </div>
          </div>

          {/* Primary Consultation CTAs */}
          <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 shadow-sm flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onConsultFinding(report)}
              className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold shadow-xs transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]">forum</span>
              <span>Tanyakan Hasil Lab ke Konsultasi</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onScheduleSpecialist(
                  isAbnormalReport ? "dr. Hendra, Sp.PD" : "Dr. Aisyah Putri, Sp.PD",
                  "Spesialis Penyakit Dalam"
                )
              }
              className="w-full py-2.5 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">
                calendar_month
              </span>
              <span>Buat Janji Telekonsultasi Spesialis</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSavedRecord(true);
                onSaveToRecords(report);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">
                {savedRecord ? "done" : "bookmark_add"}
              </span>
              <span>
                {savedRecord
                  ? "Tersimpan di Rekam Medis & Jadwal"
                  : "Simpan ke Rekam Medis & Jadwal"}
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
