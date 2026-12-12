import React, { useState } from "react";

import type {
  BriefQuestion,
  HabitItem,
  LabReport,
  PersonalHealthBriefState,
} from "../types/medai";
import {
  buildHealthBriefMarkdown,
  copyTextToClipboard,
  downloadTextFile,
} from "../utils/healthBriefMarkdown";

interface PersonalHealthBriefViewProps {
  brief: PersonalHealthBriefState;
  onUpdateBrief: (updater: (prev: PersonalHealthBriefState) => PersonalHealthBriefState) => void;
  labReports: LabReport[];
  habits: HabitItem[];
  hydrationLiters: number;
  medReminderTaken: boolean;
  onOpenLabDetail: (labId: string) => void;
  onOpenConsultation: () => void;
  onResetData: () => void;
  onNotify: (msg: string) => void;
}

const DOCTOR_NOTE_TEMPLATES = [
  "Diagnosis kerja dokter: ",
  "Instruksi obat & jeda minum: ",
  "Tanda bahaya yang perlu dipantau: ",
  "Jadwal kontrol / lab lanjutan: ",
];

export const PersonalHealthBriefView: React.FC<PersonalHealthBriefViewProps> = ({
  brief,
  onUpdateBrief,
  labReports,
  habits,
  hydrationLiters,
  medReminderTaken,
  onOpenLabDetail,
  onOpenConsultation,
  onResetData,
  onNotify,
}) => {
  const [isEditingContext, setIsEditingContext] = useState(false);
  const [isEditingActions, setIsEditingActions] = useState(false);
  const [newSymptom, setNewSymptom] = useState("");
  const [newTrigger, setNewTrigger] = useState("");
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [newQuestionText, setNewQuestionText] = useState("");
  const [newQuestionReason, setNewQuestionReason] = useState("");
  const [newQuestionPriority, setNewQuestionPriority] = useState<"Tinggi" | "Sedang">("Tinggi");

  const checkedCount = brief.questions.filter((q) => q.checked).length;
  const totalQuestions = brief.questions.length;
  const progressPct =
    totalQuestions > 0 ? Math.round((checkedCount / totalQuestions) * 100) : 0;

  const takenMeds = habits.filter((h) => h.completed);
  const pendingMeds = habits.filter((h) => !h.completed);

  const handleCopyBrief = async () => {
    const md = buildHealthBriefMarkdown({
      brief,
      labReports,
      habits,
      hydrationLiters,
      medReminderTaken,
    });
    const ok = await copyTextToClipboard(md);
    onNotify(
      ok
        ? "Personal Health Brief berhasil disalin ke clipboard"
        : "Gagal mengakses clipboard; gunakan tombol Unduh .md"
    );
  };

  const handleDownloadMarkdown = () => {
    const md = buildHealthBriefMarkdown({
      brief,
      labReports,
      habits,
      hydrationLiters,
      medReminderTaken,
    });
    const dateSlug = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `MedAI_Personal_Health_Brief_${dateSlug}.md`,
      md,
      "text/markdown;charset=utf-8"
    );
    onNotify("Berkas Personal Health Brief (.md) berhasil diunduh");
  };

  const toggleConsultationMode = () => {
    onUpdateBrief((prev) => {
      const nextMode = !prev.consultationMode;
      onNotify(
        nextMode
          ? "Mode Konsultasi diaktifkan: checklist pertanyaan & catatan dokter siap dipakai"
          : "Kembali ke Mode Persiapan Brief"
      );
      return {
        ...prev,
        consultationMode: nextMode,
      };
    });
  };

  const toggleQuestionChecked = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === id ? { ...q, checked: !q.checked } : q
      ),
    }));
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) return;
    const item: BriefQuestion = {
      id: `q-${Date.now()}`,
      question: newQuestionText.trim(),
      reason:
        newQuestionReason.trim() ||
        "Ditambahkan langsung oleh pasien untuk konfirmasi selama sesi konsultasi.",
      priority: newQuestionPriority,
      checked: false,
    };
    onUpdateBrief((prev) => ({
      ...prev,
      questions: [...prev.questions, item],
      lastUpdated: "Baru saja diperbarui",
    }));
    setNewQuestionText("");
    setNewQuestionReason("");
    setShowAddQuestion(false);
    onNotify("Pertanyaan prioritas ditambahkan ke Health Brief");
  };

  const handleRemoveQuestion = (id: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id),
    }));
  };

  const handleAddSymptom = () => {
    const val = newSymptom.trim();
    if (!val) return;
    onUpdateBrief((prev) => ({
      ...prev,
      accompanyingSymptoms: [...prev.accompanyingSymptoms, val],
      lastUpdated: "Baru saja diperbarui",
    }));
    setNewSymptom("");
  };

  const handleAddTrigger = () => {
    const val = newTrigger.trim();
    if (!val) return;
    onUpdateBrief((prev) => ({
      ...prev,
      triggers: [...prev.triggers, val],
      lastUpdated: "Baru saja diperbarui",
    }));
    setNewTrigger("");
  };

  const appendDoctorNoteTemplate = (snippet: string) => {
    onUpdateBrief((prev) => ({
      ...prev,
      doctorNotes: prev.doctorNotes.trim()
        ? `${prev.doctorNotes.trimEnd()}\n- ${snippet}`
        : `- ${snippet}`,
      lastUpdated: "Baru saja diperbarui",
    }));
  };

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* Top Brief Header + Mode Konsultasi Toggle + Export Actions */}
      <section className="bg-surface-container-lowest rounded-xl border-y border-outline-variant/30 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2 text-xs text-primary font-semibold">
            <span>Personal Health Brief</span>
            <span aria-hidden="true">·</span>
            <span className="text-on-surface-variant font-normal tabular-nums">
              {brief.lastUpdated}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-[2rem] font-bold text-on-surface tracking-tight">
            Ringkasan Persiapan &amp; Pendamping Konsultasi
          </h1>
          <p className="text-sm text-on-surface-variant">
            Merangkum keluhan, gejala penyerta, riwayat obat &amp; hasil lab, serta daftar
            pertanyaan prioritas untuk dokter.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Toggle Mode Konsultasi */}
          <button
            type="button"
            role="switch"
            aria-checked={brief.consultationMode}
            onClick={toggleConsultationMode}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2.5 transition-colors whitespace-nowrap ${
              brief.consultationMode
                ? "bg-primary text-on-primary border-primary shadow-xs"
                : "bg-surface-container-low text-on-surface border-outline-variant/30 hover:bg-surface-container"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {brief.consultationMode ? "fact_check" : "checklist"}
            </span>
            <span>Mode Konsultasi</span>
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                brief.consultationMode ? "bg-white/25 justify-end" : "bg-outline-variant/60 justify-start"
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs block" />
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="px-3.5 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/25 text-on-surface text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">content_copy</span>
            <span>Salin Brief</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="px-3.5 py-2.5 rounded-xl bg-tertiary hover:opacity-95 text-on-tertiary text-xs font-semibold flex items-center gap-1.5 transition-opacity whitespace-nowrap shadow-xs"
          >
            <span className="material-symbols-outlined text-[17px]">download</span>
            <span>Unduh .md</span>
          </button>

          <button
            type="button"
            onClick={onResetData}
            title="Kembalikan data contoh awal"
            className="px-3 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container border border-outline-variant/25 text-on-surface-variant hover:text-on-surface text-xs font-medium flex items-center gap-1 transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            <span>Reset</span>
          </button>
        </div>
      </section>

      {/* ACTIVE MODE KONSULTASI PANEL */}
      {brief.consultationMode && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Interactive Question Checklist during Consultation */}
          <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl border border-primary/35 p-5 flex flex-col gap-4 shadow-xs">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <span className="text-xs font-semibold text-primary">
                  Mode Konsultasi Aktif · Checklist Tanya Dokter
                </span>
                <h2 className="font-display text-lg font-bold text-on-surface mt-0.5">
                  Centang Pertanyaan Saat Sesi Berlangsung
                </h2>
              </div>
              <div className="text-right tabular-nums">
                <span className="text-sm font-bold text-primary">
                  {checkedCount}/{totalQuestions} Terbahas
                </span>
                <div className="w-28 h-1.5 bg-surface-container rounded-full overflow-hidden mt-1">
                  <div
                    className="bg-primary h-full rounded-full transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {brief.questions.map((q, index) => (
                <label
                  key={q.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                    q.checked
                      ? "bg-primary/5 border-primary/30"
                      : "bg-surface-container-low/70 border-outline-variant/25 hover:bg-surface-container-low"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={q.checked}
                    onChange={() => toggleQuestionChecked(q.id)}
                    className="w-4.5 h-4.5 mt-0.5 accent-primary shrink-0"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-tertiary tabular-nums">
                        Pertanyaan {index + 1} · Prioritas {q.priority}
                      </span>
                      {q.checked && (
                        <span className="text-[11px] font-semibold text-primary">Sudah ditanyakan</span>
                      )}
                    </div>
                    <p
                      className={`text-sm font-semibold leading-snug ${
                        q.checked ? "line-through text-on-surface-variant" : "text-on-surface"
                      }`}
                    >
                      {q.question}
                    </p>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      Alasan relevan: {q.reason}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Right 5 Cols: Catatan Arahan Dokter */}
          <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-5 flex flex-col gap-4 shadow-xs">
            <div>
              <span className="text-xs font-semibold text-tertiary">
                Pencatatan Langsung
              </span>
              <h2 className="font-display text-lg font-bold text-on-surface mt-0.5">
                Catatan Arahan Dokter
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Catat penjelasan diagnosis kerja, aturan obat, atau jadwal kontrol. Otomatis ikut
                saat menyalin atau mengunduh `.md`.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DOCTOR_NOTE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => appendDoctorNoteTemplate(tpl)}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-xs font-medium text-on-surface transition-colors"
                >
                  + {tpl.replace(": ", "")}
                </button>
              ))}
            </div>

            <textarea
              rows={8}
              value={brief.doctorNotes}
              onChange={(e) =>
                onUpdateBrief((prev) => ({
                  ...prev,
                  doctorNotes: e.target.value,
                  lastUpdated: "Baru saja diperbarui",
                }))
              }
              placeholder="Tuliskan arahan dokter selama konsultasi berlangsung (misal: tetap lanjut Paracetamol bila demam >38°C, kontrol ulang jika nyeri kepala menetap >3 hari, cek CRP bila demam naik)..."
              className="w-full rounded-xl bg-surface-container-low border border-outline-variant/30 p-3.5 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:border-primary leading-relaxed resize-y"
            />

            <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
              <span className="tabular-nums">
                {brief.doctorNotes.length} karakter tersimpan
              </span>
              {brief.doctorNotes.trim() && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBrief((prev) => ({ ...prev, doctorNotes: "" }))
                  }
                  className="text-error hover:underline font-medium"
                >
                  Bersihkan catatan
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* STRUCTURED 4-SECTION PERSONAL HEALTH BRIEF */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: 1. Keluhan & Linimasa, 2. Gejala & Pemicu, 3. Obat & Lab */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* 1. Keluhan Utama & Linimasa */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 p-5 flex flex-col gap-3 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  medical_information
                </span>
                <h2 className="font-display text-base font-bold text-on-surface">
                  01. Keluhan Utama &amp; Linimasa
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingContext((v) => !v)}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[15px]">
                  {isEditingContext ? "check" : "edit"}
                </span>
                <span>{isEditingContext ? "Selesai Edit" : "Ubah Teks"}</span>
              </button>
            </div>

            {isEditingContext ? (
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-on-surface-variant">
                    Keluhan Utama
                  </span>
                  <textarea
                    rows={2}
                    value={brief.mainComplaint}
                    onChange={(e) =>
                      onUpdateBrief((prev) => ({
                        ...prev,
                        mainComplaint: e.target.value,
                        lastUpdated: "Baru saja diperbarui",
                      }))
                    }
                    className="w-full rounded-lg bg-surface-container-low border border-outline-variant/30 p-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-semibold text-on-surface-variant">
                    Linimasa Perkembangan
                  </span>
                  <textarea
                    rows={2}
                    value={brief.timeline}
                    onChange={(e) =>
                      onUpdateBrief((prev) => ({
                        ...prev,
                        timeline: e.target.value,
                        lastUpdated: "Baru saja diperbarui",
                      }))
                    }
                    className="w-full rounded-lg bg-surface-container-low border border-outline-variant/30 p-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </label>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="bg-surface-container-low/80 p-3.5 rounded-xl">
                  <span className="text-xs font-semibold text-on-surface-variant block mb-1">
                    Keluhan Utama
                  </span>
                  <p className="text-sm text-on-surface font-medium leading-relaxed">
                    {brief.mainComplaint}
                  </p>
                </div>
                <div className="bg-surface-container-low/80 p-3.5 rounded-xl">
                  <span className="text-xs font-semibold text-on-surface-variant block mb-1">
                    Linimasa &amp; Pola Waktu
                  </span>
                  <p className="text-sm text-on-surface leading-relaxed tabular-nums">
                    {brief.timeline}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 2. Gejala Penyerta & Pemicu */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 p-5 flex flex-col gap-4 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-tertiary text-[20px]">
                symptoms
              </span>
              <h2 className="font-display text-base font-bold text-on-surface">
                02. Gejala Penyerta &amp; Pemicu
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Gejala Penyerta */}
              <div className="bg-surface-container-low/65 rounded-xl p-3.5 flex flex-col gap-2.5">
                <span className="text-xs font-bold text-on-surface">Gejala Penyerta</span>
                <ul className="flex flex-col gap-1.5 text-xs text-on-surface">
                  {brief.accompanyingSymptoms.map((sym, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2">
                      <span className="leading-relaxed">• {sym}</span>
                      <button
                        type="button"
                        aria-label={`Hapus ${sym}`}
                        onClick={() =>
                          onUpdateBrief((prev) => ({
                            ...prev,
                            accompanyingSymptoms: prev.accompanyingSymptoms.filter(
                              (_, i) => i !== idx
                            ),
                          }))
                        }
                        className="text-on-surface-variant hover:text-error shrink-0"
                      >
                        <span className="material-symbols-outlined text-[15px]">close</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newSymptom}
                    onChange={(e) => setNewSymptom(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddSymptom();
                      }
                    }}
                    placeholder="Tambah gejala..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddSymptom}
                    className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold shrink-0"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Pemicu */}
              <div className="bg-surface-container-low/65 rounded-xl p-3.5 flex flex-col gap-2.5">
                <span className="text-xs font-bold text-on-surface">Pemicu Teridentifikasi</span>
                <ul className="flex flex-col gap-1.5 text-xs text-on-surface">
                  {brief.triggers.map((trg, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2">
                      <span className="leading-relaxed">• {trg}</span>
                      <button
                        type="button"
                        aria-label={`Hapus ${trg}`}
                        onClick={() =>
                          onUpdateBrief((prev) => ({
                            ...prev,
                            triggers: prev.triggers.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-on-surface-variant hover:text-error shrink-0"
                      >
                        <span className="material-symbols-outlined text-[15px]">close</span>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newTrigger}
                    onChange={(e) => setNewTrigger(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTrigger();
                      }
                    }}
                    placeholder="Tambah pemicu..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleAddTrigger}
                    className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold shrink-0"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 3. Hal yang Sudah Dilakukan / Obat & Hasil Lab Terkait */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 p-5 flex flex-col gap-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  medication_liquid
                </span>
                <h2 className="font-display text-base font-bold text-on-surface">
                  03. Tindakan Mandiri, Obat &amp; Hasil Lab Terkait
                </h2>
              </div>
              <span className="text-xs text-primary font-medium tabular-nums">
                Tersinkron Otomatis
              </span>
            </div>

            <div className="bg-surface-container-low/80 p-3.5 rounded-xl flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-semibold text-on-surface">Tindakan &amp; Hidrasi Mandiri</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-primary font-semibold">
                    Hidrasi {hydrationLiters.toFixed(2)}L / 2.50L
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditingActions((v) => !v)}
                    className="text-primary font-semibold hover:underline"
                  >
                    {isEditingActions ? "Selesai" : "Ubah"}
                  </button>
                </div>
              </div>
              {isEditingActions ? (
                <textarea
                  rows={2}
                  value={brief.actionsTakenNotes}
                  onChange={(e) =>
                    onUpdateBrief((prev) => ({
                      ...prev,
                      actionsTakenNotes: e.target.value,
                      lastUpdated: "Baru saja diperbarui",
                    }))
                  }
                  className="w-full rounded-lg bg-surface-container-lowest border border-outline-variant/30 p-2.5 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
              ) : (
                <p className="text-on-surface-variant leading-relaxed">{brief.actionsTakenNotes}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-surface-container-low/65 space-y-1.5">
                <span className="font-semibold text-on-surface block">
                  Sudah Diminum Hari Ini ({takenMeds.length})
                </span>
                {takenMeds.length > 0 ? (
                  <ul className="space-y-1 text-on-surface-variant">
                    {takenMeds.map((m) => (
                      <li key={m.id}>✓ {m.name}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-on-surface-variant">Belum ada obat ditandai selesai.</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-surface-container-low/65 space-y-1.5">
                <span className="font-semibold text-on-surface block">
                  Terjadwal / Bila Perlu ({pendingMeds.length})
                </span>
                {pendingMeds.length > 0 ? (
                  <ul className="space-y-1 text-on-surface-variant">
                    {pendingMeds.map((m) => (
                      <li key={m.id}>• {m.name}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-on-surface-variant">Semua jadwal obat hari ini selesai.</p>
                )}
              </div>
            </div>

            {/* Linked Lab Reports */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-bold text-on-surface">
                Ringkasan Hasil Lab Terlampir ({labReports.length})
              </span>
              {labReports.map((lab) => {
                const isAbn = lab.overallStatus === "abnormal";
                const flagged = lab.biomarkers.filter((b) => b.status !== "normal");
                return (
                  <div
                    key={lab.id}
                    className="p-3 rounded-xl bg-surface-container-low/75 border border-outline-variant/20 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-on-surface truncate">
                          {lab.title}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            isAbn ? "text-error" : "text-primary"
                          }`}
                        >
                          {isAbn ? "Perlu Perhatian" : "Normal"}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums truncate">
                        {lab.testCode} ·{" "}
                        {flagged.length > 0
                          ? flagged.map((b) => `${b.name} ${b.value} ${b.unit}`).join(", ")
                          : `${lab.biomarkers.length} parameter normal`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenLabDetail(lab.id)}
                      className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary text-xs font-semibold shrink-0 whitespace-nowrap"
                    >
                      Detail Lab
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right 5 Cols: 4. Daftar Pertanyaan Prioritas + Alasan + Catatan Batas Peran */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 p-5 flex flex-col gap-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-on-surface">
                  04. Daftar Pertanyaan Prioritas untuk Dokter
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  Dilengkapi alasan klinis singkat mengapa setiap poin penting ditanyakan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddQuestion((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/15 text-primary text-xs font-semibold shrink-0 whitespace-nowrap"
              >
                + Tambah
              </button>
            </div>

            {showAddQuestion && (
              <form
                onSubmit={handleAddQuestion}
                className="bg-surface-container-low rounded-xl p-3.5 border border-primary/25 flex flex-col gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="Tulis pertanyaan yang ingin Anda sampaikan..."
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
                <input
                  type="text"
                  value={newQuestionReason}
                  onChange={(e) => setNewQuestionReason(e.target.value)}
                  placeholder="Alasan singkat mengapa pertanyaan ini relevan..."
                  className="w-full px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={newQuestionPriority}
                    onChange={(e) =>
                      setNewQuestionPriority(e.target.value as "Tinggi" | "Sedang")
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/30 text-xs text-on-surface"
                  >
                    <option value="Tinggi">Prioritas Tinggi</option>
                    <option value="Sedang">Prioritas Sedang</option>
                  </select>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold"
                  >
                    Simpan Pertanyaan
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-3">
              {brief.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl bg-surface-container-low/75 border border-outline-variant/20 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span
                      className={`font-semibold ${
                        q.priority === "Tinggi" ? "text-error" : "text-tertiary"
                      }`}
                    >
                      Prioritas {q.priority} · #{idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      {q.checked && (
                        <span className="text-primary font-semibold">✓ Terbahas</span>
                      )}
                      <button
                        type="button"
                        aria-label="Hapus pertanyaan"
                        onClick={() => handleRemoveQuestion(q.id)}
                        className="text-on-surface-variant hover:text-error"
                      >
                        <span className="material-symbols-outlined text-[15px]">delete</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-semibold text-on-surface leading-snug">
                    {q.question}
                  </p>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    <strong className="text-on-surface font-medium">Alasan relevan:</strong>{" "}
                    {q.reason}
                  </p>
                </div>
              ))}
            </div>

            {!brief.consultationMode && (
              <button
                type="button"
                onClick={toggleConsultationMode}
                className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">checklist</span>
                <span>Aktifkan Mode Konsultasi (Checklist &amp; Catatan Dokter)</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenConsultation}
              className="w-full py-2.5 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">forum</span>
              <span>Bawa Pertanyaan ke Konsultasi</span>
            </button>
          </section>

          {/* Catatan Batas Peran Medis */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/30 p-4 flex items-start gap-3">
            <span className="material-symbols-outlined text-tertiary text-[20px] shrink-0 mt-0.5">
              shield
            </span>
            <div className="space-y-1 text-xs">
              <span className="font-bold text-on-surface block">
                Catatan Batas Peran Aplikasi
              </span>
              <p className="text-on-surface-variant leading-relaxed">
                Aplikasi MedAI dan panel Personal Health Brief membantu persiapan konsultasi serta
                pencatatan kesehatan personal secara terstruktur. <strong>Bukan pengganti
                diagnosis, resep, maupun keputusan medis</strong> dari dokter atau tenaga kesehatan
                berlisensi.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
