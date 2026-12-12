import React, { useEffect, useRef, useState } from "react";

import { ASSETS } from "../data/initialData";
import type { ChatMessage, LabReport } from "../types/medai";
import {
  createIndonesianDictation,
  SpeechRecognitionInstance,
} from "../utils/speechDictation";
import {
  copyTextToClipboard,
  downloadTextFile,
  postApiJson,
} from "../utils/healthBriefMarkdown";

interface ConsultationViewProps {
  mode: "live" | "lab-followup";
  onChangeMode: (mode: "live" | "lab-followup") => void;
  liveMessages: ChatMessage[];
  labMessages: ChatMessage[];
  onAppendMessage: (mode: "live" | "lab-followup", msg: ChatMessage) => void;
  activeLab: LabReport;
  onOpenUploadModal: () => void;
  onOpenLabDetail: (labId: string) => void;
  onScheduleTeleconsult: (doctorName: string, specialty: string) => void;
  onSaveEhr: (noteTitle: string) => void;
  onNotify: (msg: string) => void;
}

const TRIAGE_SYMPTOMS = [
  { id: "fever", label: "Demam / Suhu tubuh >37.5°C", icon: "thermostat" },
  { id: "throat", label: "Nyeri tenggorokan / Batuk / Pilek", icon: "coronavirus" },
  { id: "dysuria", label: "Nyeri saat buang air kecil (Anyang-anyangan)", icon: "water_drop" },
  { id: "fatigue", label: "Lemas berlebih / Badan pegal linu", icon: "bed" },
];

export const ConsultationView: React.FC<ConsultationViewProps> = ({
  mode,
  onChangeMode,
  liveMessages,
  labMessages,
  onAppendMessage,
  activeLab,
  onOpenUploadModal,
  onOpenLabDetail,
  onScheduleTeleconsult,
  onSaveEhr,
  onNotify,
}) => {
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showLabDrawer, setShowLabDrawer] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [checkedSymptoms, setCheckedSymptoms] = useState<string[]>([
    "Nyeri tenggorokan / Batuk / Pilek",
  ]);
  const [dynamicFollowUps, setDynamicFollowUps] = useState<string[]>([]);
  const [savedEhr, setSavedEhr] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const messages = mode === "live" ? liveMessages : labMessages;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isTyping, mode]);

  const toggleSymptom = (label: string) => {
    setCheckedSymptoms((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim();
    if (!text || isTyping) return;

    const nowStr =
      new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB";

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: "user",
      senderName: "Amanda",
      time: nowStr,
      text,
    };

    onAppendMessage(mode, userMsg);
    if (!overrideText) setInputText("");
    setIsTyping(true);

    try {
      const data = await postApiJson<{
        reply: string;
        urgencyNote?: string;
        actionSteps?: string[];
        suggestedFollowUps?: string[];
      }>(
        "/api/ai/chat",
        {
          messages: [...messages, userMsg].map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
          contextMode: mode === "lab-followup" ? "lab-followup" : "live",
          activeLab,
          checkedSymptoms,
        },
        "Gagal menerima respons dari layanan konsultasi."
      );

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: "ai",
        senderName: "MedAI",
        time:
          new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
        text: data.reply,
        urgencyNote: data.urgencyNote || undefined,
        actionSteps: Array.isArray(data.actionSteps) ? data.actionSteps : undefined,
      };
      onAppendMessage(mode, aiMsg);
      if (Array.isArray(data.suggestedFollowUps) && data.suggestedFollowUps.length > 0) {
        setDynamicFollowUps(data.suggestedFollowUps);
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Koneksi konsultasi gagal.";
      onNotify(errMsg);
    } finally {
      setIsTyping(false);
    }
  };

  const handleMicToggle = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const recognition = createIndonesianDictation({
      onTranscript: (transcript) => {
        setInputText((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        onNotify("Dikte suara ditambahkan ke kolom pesan");
      },
      onError: (msg) => {
        setIsRecording(false);
        onNotify(msg);
      },
      onEnd: () => {
        setIsRecording(false);
      },
    });
    if (!recognition) return;
    recognitionRef.current = recognition;
    setIsRecording(true);
    recognition.start();
    onNotify("Mendengarkan keluhan suara Anda (Bahasa Indonesia)...");
  };

  const handleDownloadSummary = () => {
    const lines = [
      `MEDAI RINGKASAN KONSULTASI KLINIS`,
      `Sesi: ${mode === "live" ? "#MED-8842 (Konsultasi Langsung)" : "#LAB-8849-IDN (Leukosit Tinggi)"}`,
      `Format: Rekam Medis Terstruktur (FHIR R4)`,
      ``,
      ...messages.map((m) => `[${m.time}] ${m.senderName}: ${m.text}`),
    ].join("\n");
    downloadTextFile(
      `MedAI_Konsultasi_${mode === "live" ? "MED8842" : "LAB8849"}.txt`,
      lines
    );
    onNotify("Ringkasan medis PDF/teks berhasil diunduh");
    setShowExportModal(false);
  };

  const quickChips =
    dynamicFollowUps.length > 0
      ? dynamicFollowUps
      : mode === "lab-followup"
      ? [
          "Obat apa yang aman dikonsumsi?",
          "Apakah perlu tes CRP lanjutan?",
          "Kapan leukosit akan normal?",
        ]
      : [
          "Mata agak kabur saat melihat cahaya",
          "Apakah aman minum Paracetamol setelah makan?",
          "Kapan saya harus konsultasi dokter saraf?",
        ];

  return (
    <div className="flex flex-col gap-4 max-w-4xl mx-auto w-full pb-28 lg:pb-6">
      {/* Mode Switcher Tabs */}
      <div className="flex items-center justify-between gap-3 flex-wrap border-b border-outline-variant/30 pb-3">
        <div className="inline-flex gap-1">
          <button
            type="button"
            onClick={() => {
              onChangeMode("live");
              setDynamicFollowUps([]);
            }}
            className={`px-3.5 py-2 border-b-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === "live"
                ? "border-primary text-primary"
                : "border-transparent text-on-surface-variant hover:text-on-surface"
            }`}
          >
            Konsultasi Langsung (#MED-8842)
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeMode("lab-followup");
              setDynamicFollowUps([]);
            }}
            className={`px-3.5 py-2 border-b-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              mode === "lab-followup"
            }`}
          >
            Follow-Up Lab Leukosit (14.800 /µL)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowExportModal(true)}
          className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/25 hover:bg-surface-container-low text-on-surface text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">share</span>
          <span>Ekspor Ringkasan</span>
        </button>
      </div>

      {/* Session / Lab Context Header Card */}
      {mode === "live" ? (
        <section className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined material-symbols-filled text-[20px]">
                  forum
                </span>
              </div>
              <div className="min-w-0">
                <span className="text-sm font-bold text-on-surface block truncate">
                  Sesi Konsultasi #MED-8842
                </span>
                <span className="text-xs text-on-surface-variant">
                  Asisten Klinis MedAI · Terhubung dengan Rekam Kesehatan
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-surface-container-low text-on-secondary-container text-xs font-medium shrink-0">
              <span className="material-symbols-outlined text-[14px] text-primary">lock</span>
              <span>Data sesi terenkripsi saat tersimpan</span>
            </span>
          </div>

          <div className="bg-surface-container-low rounded-lg p-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-primary text-[19px] shrink-0">
                person_pin
              </span>
              <p className="text-xs text-on-surface truncate">
                <strong className="font-semibold">Amanda (29 th)</strong> · Nyeri Kepala &amp; Mual
                Ringan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenLabDetail("lab-normal-main")}
              className="text-xs text-primary font-semibold hover:underline shrink-0"
            >
              Riwayat Rekam
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 shadow-xs flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">forum</span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-base font-bold text-on-surface">MedAI</h2>
                  <span className="text-[11px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                    Asisten Persiapan Konsultasi
                  </span>
                </div>
                <span className="text-xs text-on-surface-variant">
                  Terkoneksi Rekam Lab · 10 Des 2026
                </span>
              </div>
            </div>
          </div>

          {/* Active Lab Context Banner */}
          <div className="bg-surface-container-low rounded-xl p-3.5 border border-outline-variant/20">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0 mt-0.5">
                  <span className="material-symbols-outlined text-[18px]">warning</span>
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-medium text-on-surface-variant">
                      Hematologi Rutin (Klinik Diagnostika)
                    </span>
                    <span className="text-[11px] font-semibold text-on-error-container bg-error-container px-2 py-0.5 rounded">
                      Abnormal
                    </span>
                  </div>
                  <div className="font-display text-base font-bold text-error mt-0.5 tabular-nums">
                    Leukosit: 14.800 /µL{" "}
                    <span className="text-xs text-on-surface-variant font-normal">
                      (Normal: 4.500 – 11.000)
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowLabDrawer((v) => !v)}
                className="text-primary hover:underline text-xs font-semibold flex items-center gap-0.5 shrink-0 py-1 px-2"
              >
                <span>{showLabDrawer ? "Tutup" : "Detail"}</span>
                <span className="material-symbols-outlined text-[16px]">
                  {showLabDrawer ? "expand_less" : "expand_more"}
                </span>
              </button>
            </div>

            {showLabDrawer && (
              <div className="mt-3 pt-3 border-t border-outline-variant/25 flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2 bg-surface-container-lowest p-2.5 rounded-lg">
                  <div>
                    <span className="text-[11px] text-on-surface-variant block">Hemoglobin</span>
                    <span className="text-sm font-semibold text-on-surface tabular-nums">
                      13.8 g/dL <span className="text-primary text-[11px]">✓ Normal</span>
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-on-surface-variant block">Trombosit</span>
                    <span className="text-sm font-semibold text-on-surface tabular-nums">
                      260.000 /µL <span className="text-primary text-[11px]">✓ Normal</span>
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-primary">
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">lock</span>
                    <span>Data diverifikasi klinis</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenLabDetail("lab-abnormal-wbc")}
                    className="underline font-semibold flex items-center gap-0.5"
                  >
                    <span>Lihat Hasil Lengkap</span>
                    <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Chat Stream */}
      <div className="flex flex-col gap-4">
        <div className="flex justify-center">
          <span className="bg-surface-container px-3.5 py-1 rounded-full text-xs text-on-surface-variant tabular-nums">
            {mode === "live"
              ? "Hari ini, 10:12 WIB · Triage Otomatis"
              : "Sesi Klinis Dimulai · Rekam Lab Hematologi terhubung aman"}
          </span>
        </div>

        {messages.map((msg) => {
          if (msg.sender === "user") {
            return (
              <div key={msg.id} className="flex items-end justify-end gap-2 self-end max-w-[90%]">
                <div className="bg-primary text-on-primary p-3.5 rounded-2xl rounded-br-sm shadow-xs flex flex-col gap-2">
                  <p className="text-sm leading-relaxed">{msg.text}</p>

                  {msg.attachment && (
                    <div className="bg-white/15 rounded-xl p-2.5 flex items-center justify-between gap-2 border border-white/20">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-white text-primary flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[20px]">description</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block truncate">
                            {msg.attachment.fileName}
                          </span>
                          <span className="text-[11px] opacity-90">
                            {msg.attachment.fileSize} · Terbaca Otomatis
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Lihat lampiran lab"
                        onClick={() =>
                          onOpenLabDetail(msg.attachment?.labId || "lab-normal-main")
                        }
                        className="w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0"
                      >
                        <span className="material-symbols-outlined text-[18px]">visibility</span>
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-1 text-[11px] opacity-85 tabular-nums">
                    <span>{msg.time}</span>
                    <span className="material-symbols-outlined text-[14px]">done_all</span>
                  </div>
                </div>
                <img
                  src={ASSETS.amandaAvatar}
                  alt={msg.senderName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover shrink-0 mb-1"
                />
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex items-start gap-2.5 max-w-[96%]">
              <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 mt-1 shadow-xs">
                <span className="material-symbols-outlined text-[18px]">
                  {msg.labOcrCard ? "document_scanner" : "forum"}
                </span>
              </div>

              <div className="flex flex-col gap-3 min-w-0 flex-1">
                {/* Pesan Asisten */}
                <div className="bg-surface-container-lowest p-4 rounded-2xl rounded-tl-sm border border-outline-variant/25 shadow-xs flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-primary flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">stethoscope</span>
                      <span>{msg.senderName}</span>
                    </span>
                    <span className="text-[11px] text-on-surface-variant tabular-nums">
                      {msg.time}
                    </span>
                  </div>

                  <p className="text-sm text-on-surface leading-relaxed">{msg.text}</p>

                  {msg.urgencyNote && (
                    <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs font-medium flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px] shrink-0">info</span>
                      <span>{msg.urgencyNote}</span>
                    </div>
                  )}

                  {msg.actionSteps && msg.actionSteps.length > 0 && (
                    <ul className="flex flex-col gap-1.5 text-xs text-on-surface bg-surface-container-low p-3 rounded-xl">
                      {msg.actionSteps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="material-symbols-outlined text-primary text-[16px] shrink-0 mt-0.5">
                            check_circle
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Lab Highlight Card (Leukosit Tinggi) */}
                  {msg.labHighlightCard && (
                    <div className="bg-surface-container-low p-3.5 rounded-xl flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 text-error font-semibold text-xs">
                        <span className="material-symbols-outlined text-[16px]">emergency</span>
                        <span>{msg.labHighlightCard.title}</span>
                      </div>
                      <p className="text-xs text-on-surface leading-relaxed">
                        {msg.labHighlightCard.body}
                      </p>
                      <span className="text-[11px] text-on-surface-variant font-medium pt-1 tabular-nums">
                        {msg.labHighlightCard.subMeta}
                      </span>
                    </div>
                  )}

                  {/* Diagnostic Summary Card (Live Migraine) */}
                  {msg.diagnosticCard && (
                    <div className="flex flex-col gap-3 pt-1">
                      <div className="flex items-center justify-between flex-wrap gap-1">
                        <span className="text-xs font-semibold text-tertiary flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">psychology</span>
                          <span>{msg.diagnosticCard.badge}</span>
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-on-surface">
                        {msg.diagnosticCard.title}
                      </h3>

                      <div className="space-y-1">
                        <div className="flex justify-between text-xs tabular-nums">
                          <span className="text-on-surface-variant">
                            Kesesuaian Indikator Klinis
                          </span>
                          <span className="font-bold text-primary">
                            Probabilitas {msg.diagnosticCard.probability}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${msg.diagnosticCard.probability}%` }}
                          />
                        </div>
                      </div>

                      <div className="bg-surface-container-low rounded-xl p-3 space-y-1">
                        <div className="flex items-center gap-1.5 text-primary text-xs font-semibold">
                          <span className="material-symbols-outlined text-[16px]">verified</span>
                          <span>{msg.diagnosticCard.icdNote}</span>
                        </div>
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                          {msg.diagnosticCard.clinicalNote}
                        </p>
                      </div>

                      <div className="flex items-center justify-between bg-amber-50 dark:bg-amber-950/40 rounded-xl p-3">
                        <div>
                          <span className="text-[11px] text-amber-900 dark:text-amber-300 font-bold block">
                            {msg.diagnosticCard.urgencyTitle}
                          </span>
                          <span className="text-xs text-amber-800 dark:text-amber-200 font-semibold">
                            {msg.diagnosticCard.urgencyLevel}
                          </span>
                        </div>
                        <span className="material-symbols-outlined text-amber-700 dark:text-amber-300 text-[22px]">
                          warning
                        </span>
                      </div>

                      <div className="space-y-2">
                        <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-primary text-[17px]">
                            healing
                          </span>
                          <span>Tindakan Penanganan Mandiri Segera:</span>
                        </span>
                        <ul className="space-y-1.5 text-xs text-on-surface">
                          {msg.diagnosticCard.steps.map((st, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2 bg-surface-container-low/70 p-2.5 rounded-lg"
                            >
                              <span className="material-symbols-outlined text-primary text-[16px] shrink-0 mt-0.5">
                                check_circle
                              </span>
                              <span>{st}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {msg.diagnosticCard.specialist && (
                        <div className="bg-surface-container rounded-xl p-3 flex items-center gap-3">
                          <img
                            src={msg.diagnosticCard.specialist.avatarUrl}
                            alt={msg.diagnosticCard.specialist.name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <span className="text-sm font-bold text-on-surface block truncate">
                              {msg.diagnosticCard.specialist.name}
                            </span>
                            <p className="text-xs text-on-surface-variant truncate">
                              {msg.diagnosticCard.specialist.role}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 text-xs text-primary font-medium">
                              <span>★ {msg.diagnosticCard.specialist.rating}</span>
                              <span>· {msg.diagnosticCard.specialist.status}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onScheduleTeleconsult(
                              "Dr. dr. Nadia Farina, Sp.S",
                              "Spesialis Saraf (Neurologi)"
                            )
                          }
                          className="w-full bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">video_call</span>
                          <span>Jadwalkan Telekonsultasi Dr. Sp.S</span>
                        </button>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSavedEhr(true);
                              onSaveEhr("Konsultasi Migrain Tanpa Aura (#MED-8842)");
                            }}
                            className="bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5"
                          >
                            <span className="material-symbols-outlined text-[17px] text-primary">
                              {savedEhr ? "done" : "bookmark_add"}
                            </span>
                            <span>{savedEhr ? "Tersimpan" : "Simpan ke Rekam"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleSendMessage("Obat bebas apa yang paling aman untuk migrain ini?")
                            }
                            className="bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5"
                          >
                            <span className="material-symbols-outlined text-[17px] text-tertiary">
                              local_pharmacy
                            </span>
                            <span>Cek Obat Bebas</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Kartu Hasil Lab & Resep */}
                  {msg.labOcrCard && (
                    <div className="flex flex-col gap-3 pt-1">
                      <span className="text-xs font-semibold text-primary flex items-center gap-1">
                        <span className="material-symbols-outlined text-[15px]">neurology</span>
                        <span>{msg.labOcrCard.accuracy}</span>
                      </span>
                      <h3 className="font-display text-base font-bold text-on-surface">
                        {msg.labOcrCard.title}
                      </h3>

                      <div className="grid grid-cols-2 gap-2">
                        {msg.labOcrCard.biomarkers.map((b, i) => (
                          <div key={i} className="bg-surface-container-low rounded-xl p-2.5">
                            <span className="text-[11px] text-on-surface-variant block">
                              {b.name}
                            </span>
                            <span className="text-sm font-bold text-on-surface tabular-nums">
                              {b.value}
                            </span>
                            <span className="text-[10px] text-on-surface-variant block mt-0.5 tabular-nums">
                              {b.ref}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-xs font-bold text-on-surface block">
                          Resep Obat Teridentifikasi:
                        </span>
                        {msg.labOcrCard.prescriptions.map((p, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low/70"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="material-symbols-outlined text-primary text-[19px] shrink-0">
                                medication
                              </span>
                              <div className="min-w-0">
                                <span className="text-xs font-semibold text-on-surface block truncate">
                                  {p.name}
                                </span>
                                <span className="text-[11px] text-on-surface-variant block truncate">
                                  {p.dosage}
                                </span>
                              </div>
                            </div>
                            <span className="text-[11px] font-medium text-on-surface-variant shrink-0">
                              {p.category}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl p-3 border border-amber-500/20">
                        <span className="material-symbols-outlined text-amber-700 dark:text-amber-300 text-[19px] shrink-0 mt-0.5">
                          report
                        </span>
                        <div>
                          <span className="text-xs font-bold text-amber-900 dark:text-amber-200 block">
                            {msg.labOcrCard.warningTitle}
                          </span>
                          <p className="text-xs text-amber-800 dark:text-amber-200/90 leading-relaxed mt-0.5">
                            {msg.labOcrCard.warningText}
                          </p>
                        </div>
                      </div>

                      <div className="bg-surface-container-low rounded-xl p-3 space-y-1">
                        <span className="text-xs font-semibold text-primary block">
                          Rekomendasi Klinis Terpadu
                        </span>
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                          {msg.labOcrCard.integratedRecommendation}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Action Guidelines Card (Leukosit Tinggi) */}
                  {msg.actionGuidelines && (
                    <div className="flex flex-col gap-3 pt-1">
                      <div className="bg-primary/5 p-3 rounded-xl flex items-start gap-2.5">
                        <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">
                          check_circle
                        </span>
                        <div>
                          <span className="text-xs font-bold text-primary block">
                            {msg.actionGuidelines.urgencyTitle}
                          </span>
                          <p className="text-xs text-on-surface-variant mt-0.5">
                            {msg.actionGuidelines.urgencyDesc}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2">
                        <span className="text-xs font-bold text-on-surface">
                          Rekomendasi Tindak Lanjut MedAI:
                        </span>
                        {msg.actionGuidelines.steps.map((st, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2.5 bg-surface-container-low p-2.5 rounded-xl"
                          >
                            <span className="w-6 h-6 rounded-full bg-surface-container text-primary flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                              {idx + 1}
                            </span>
                            <div>
                              <span className="text-xs font-semibold text-on-surface block">
                                {st.title}
                              </span>
                              <span className="text-xs text-on-surface-variant">{st.desc}</span>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="bg-gradient-to-br from-surface-container-lowest to-primary-fixed/20 p-3.5 rounded-xl border border-outline-variant/25 flex flex-col gap-2.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[22px]">video_chat</span>
                          </div>
                          <div>
                            <span className="text-xs font-bold text-on-surface block">
                              Perlu Terapi Obat / Resep Resmi?
                            </span>
                            <span className="text-xs text-on-surface-variant">
                              {msg.actionGuidelines.specialistName} ·{" "}
                              {msg.actionGuidelines.specialistSubtitle}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onScheduleTeleconsult(
                              msg.actionGuidelines!.specialistName,
                              "Spesialis Penyakit Dalam"
                            )
                          }
                          className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[17px]">call</span>
                          <span>Hubungkan ke Dokter Spesialis</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Interactive Triage Checklist Card (Follow-up Leukosit) */}
                {msg.triageChecklist && (
                  <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/25 shadow-xs flex flex-col gap-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[15px]">quiz</span>
                      </div>
                      <span className="text-xs font-semibold text-on-surface">
                        Triage Cepat: Apakah Anda merasakan gejala ini?
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant">
                      Pilih gejala yang Anda alami dalam 48 jam terakhir:
                    </p>
                    <div className="flex flex-col gap-2">
                      {TRIAGE_SYMPTOMS.map((item) => {
                        const checked = checkedSymptoms.includes(item.label);
                        return (
                          <label
                            key={item.id}
                            className={`flex items-center gap-2.5 p-2.5 rounded-lg cursor-pointer transition-colors ${
                              checked
                                ? "bg-primary/10 text-on-surface font-medium"
                                : "bg-surface-container-low text-on-surface"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSymptom(item.label)}
                              className="w-4 h-4 accent-primary"
                            />
                            <span className="text-xs flex-1">{item.label}</span>
                            <span
                              className={`material-symbols-outlined text-[16px] ${
                                checked ? "text-primary" : "text-on-surface-variant"
                              }`}
                            >
                              {item.icon}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-on-surface-variant tabular-nums">
                        {checkedSymptoms.length} gejala ditandai
                      </span>
                      <span className="text-primary font-semibold flex items-center gap-1">
                        <span>Tersinkron ke Rekam MedAI</span>
                        <span className="material-symbols-outlined text-[14px]">done_all</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {isTyping && (
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">forum</span>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant/25 px-3.5 py-2.5 rounded-2xl text-xs text-on-surface-variant flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px] text-primary animate-spin">
                progress_activity
              </span>
              <span>MedAI sedang menyiapkan ringkasan klinis...</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Bottom Sticky Quick Chips & Input Bar */}
      <div className="sticky bottom-16 lg:bottom-2 z-20 bg-surface/95 backdrop-blur-md pt-2 pb-1 flex flex-col gap-2">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleSendMessage(chip)}
              className="shrink-0 px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/30 hover:border-primary hover:text-primary text-on-surface text-xs font-medium transition-colors whitespace-nowrap shadow-xs"
            >
              {chip}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-1.5 bg-surface-container-lowest p-1.5 rounded-2xl border border-outline-variant/30 shadow-md"
        >
          <button
            type="button"
            onClick={onOpenUploadModal}
            aria-label="Unggah Resep atau Hasil Lab"
            className="h-10 px-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary flex items-center justify-center gap-1 transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">upload_file</span>
            <span className="text-xs font-semibold hidden sm:inline">Lab/Resep</span>
          </button>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              mode === "live"
                ? "Tanya gejala, resep obat, atau hasil lab..."
                : "Tanyakan lebih lanjut hasil leukosit..."
            }
            className="flex-1 min-w-0 bg-transparent px-2.5 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none"
          />

          <button
            type="button"
            onClick={handleMicToggle}
            aria-label="Rekam suara"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
              isRecording
                ? "bg-error/10 text-error"
                : "text-on-surface-variant hover:text-primary hover:bg-surface-container-low"
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {isRecording ? "stop" : "mic"}
            </span>
          </button>

          <button
            type="submit"
            disabled={!inputText.trim() || isTyping}
            aria-label="Kirim Pesan"
            className="w-10 h-10 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-50 text-on-primary flex items-center justify-center transition-all shrink-0 shadow-xs"
          >
            <span className="material-symbols-outlined text-[20px]">send</span>
          </button>
        </form>
      </div>

      {/* Export & Referral Summary Modal */}
      {showExportModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowExportModal(false)}
        >
          <div
            className="bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl w-full max-w-lg p-6 flex flex-col gap-4 shadow-2xl border border-outline-variant/30"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[24px]">
                  description
                </span>
                <h3 className="font-display text-lg font-bold text-on-surface">
                  Ringkasan Medis Terkini
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <p className="text-xs text-on-surface-variant leading-relaxed">
              Laporan terstruktur sesi{" "}
              <strong className="text-on-surface">
                {mode === "live" ? "#MED-8842" : "#LAB-8849-IDN"}
              </strong>{" "}
              telah disiapkan dalam format rekam medis elektronik untuk dokter spesialis Anda.
            </p>

            <div className="bg-surface-container-low rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-on-surface-variant">Format Dokumen</span>
                <span className="text-on-surface font-medium">Terstruktur (FHIR R4)</span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-on-surface-variant">Rujukan Otomatis</span>
                <span className="text-primary font-semibold">
                  {mode === "live"
                    ? "Poli Saraf RS Mitra MedAI"
                    : "Poli Penyakit Dalam RS Medika"}
                </span>
              </div>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={handleDownloadSummary}
                className="flex-1 bg-primary hover:bg-primary-container text-on-primary py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">download</span>
                <span>Unduh Ringkasan</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextToClipboard(
                    `Ringkasan Konsultasi MedAI (${mode === "live" ? "#MED-8842" : "#LAB-8849-IDN"}). ${
                      messages[messages.length - 1]?.text ?? ""
                    }`
                  );
                  onNotify(
                    ok
                      ? "Ringkasan medis disalin untuk dikirim ke dokter"
                      : "Gagal menyalin ringkasan; gunakan tombol Unduh Ringkasan"
                  );
                  setShowExportModal(false);
                }}
                className="flex-1 bg-surface-container hover:bg-surface-container-high text-on-surface py-3 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">content_copy</span>
                <span>Salin Ringkasan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
