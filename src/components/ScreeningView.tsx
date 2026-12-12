import React, { useEffect, useRef, useState } from "react";

import { INITIAL_SCREENING_RESULT } from "../data/initialData";
import type { ScreeningResult } from "../types/medai";
import {
  createIndonesianDictation,
  SpeechRecognitionInstance,
} from "../utils/speechDictation";
import { postApiJson } from "../utils/healthBriefMarkdown";

interface ScreeningViewProps {
  onSaveToRecord: (result: ScreeningResult, category: string) => void;
  onConsultDoctor: (summaryPrompt: string) => void;
  onNotify: (msg: string) => void;
}

const CATEGORIES = [
  "Umum",
  "Penyakit Dalam",
  "Kardiologi",
  "Gizi",
  "Tidur & Kelelahan",
];

const QUICK_TAGS = ["Nyeri Sendi", "Batuk Kering", "Mual", "Sakit Tenggorokan"];

export const ScreeningView: React.FC<ScreeningViewProps> = ({
  onSaveToRecord,
  onConsultDoctor,
  onNotify,
}) => {
  const [category, setCategory] = useState("Umum");
  const [age, setAge] = useState("");
  const [duration, setDuration] = useState("2-3 Hari yang lalu");
  const [temperature, setTemperature] = useState("37,8");
  const [bloodPressure, setBloodPressure] = useState("120/80");
  const [heartRate, setHeartRate] = useState("76");
  const [description, setDescription] = useState(
    "Demam ringan disertai pusing di bagian dahi sejak kemarin sore. Nafsu makan sedikit menurun dan badan terasa linu."
  );
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [result, setResult] = useState<ScreeningResult>(INITIAL_SCREENING_RESULT);
  const [savedToast, setSavedToast] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const parsedTemp = parseFloat(temperature.replace(",", "."));
  const tempLabel = isNaN(parsedTemp)
    ? "Normal"
    : parsedTemp >= 38.0
    ? "Demam"
    : parsedTemp >= 37.5
    ? "Subfebris"
    : "Normal";

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleVoiceInput = () => {
    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const recognition = createIndonesianDictation({
      onTranscript: (transcript) => {
        setDescription((d) => (d.trim() ? `${d.trim()} ${transcript}` : transcript));
        onNotify("Rekaman suara ditambahkan ke deskripsi gejala");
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
    onNotify("Mendengarkan deskripsi gejala Anda (Bahasa Indonesia)...");
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      onNotify("Mohon isi deskripsi gejala terlebih dahulu.");
      return;
    }

    setIsAnalyzing(true);
    try {
      const data = await postApiJson<ScreeningResult>(
        "/api/ai/screening",
        {
          category,
          age,
          duration,
          temperature,
          bloodPressure,
          heartRate,
          description,
          tags: selectedTags,
        },
        "Gagal menganalisis gejala."
      );
      setResult({
        ...data,
        timestamp:
          new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
      });
      setSavedToast(false);
      onNotify("Analisis skrining awal selesai");
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 100);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Terjadi kesalahan saat menghubungi MedAI.";
      onNotify(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-primary">Ringkasan Pengguna</p>
          <h1 className="mt-1 font-display text-2xl sm:text-[2rem] font-bold tracking-tight text-on-surface">
            Skrining gejala
          </h1>
        </div>
        <p className="text-xs text-on-surface-variant">Skrining awal, bukan diagnosis definitif.</p>
      </div>

      {/* Desktop 2-Column Split: Form (7 cols) + AI Assessment Result (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Screening Form */}
        <section className="lg:col-span-7 bg-surface-container-lowest rounded-xl border border-outline-variant/25 overflow-hidden">
          <div className="p-5 lg:p-6 border-b border-outline-variant/20">
            <h1 className="font-display text-2xl font-bold text-on-surface">
              Form Skrining Kesehatan
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Lengkapi data keluhan untuk melihat tanda yang perlu ditinjau.
            </p>
          </div>

          <form onSubmit={handleAnalyze} className="p-5 lg:p-6 flex flex-col gap-5">
            {/* Section 1: Medical Category Selection */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface">Kategori Keluhan</span>
                <span className="text-on-surface-variant">Pilih yang paling relevan</span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                        active
                          ? "bg-primary text-on-primary shadow-xs"
                          : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Basic User Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface-variant flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-primary">person</span>
                  <span>Usia Pasien</span>
                </span>
                <input
                  type="text"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Masukkan usia"
                  className="bg-surface-container-low rounded-lg px-3.5 py-2.5 text-sm text-on-surface border border-outline-variant/25 focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-on-surface-variant flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-primary">schedule</span>
                  <span>Durasi Keluhan</span>
                </span>
                <div className="relative">
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full bg-surface-container-low rounded-lg px-3.5 py-2.5 text-sm text-on-surface border border-outline-variant/25 focus:outline-none focus:border-primary appearance-none pr-8"
                  >
                    <option value="< 24 Jam terakhir">&lt; 24 Jam terakhir</option>
                    <option value="2-3 Hari yang lalu">2-3 Hari yang lalu</option>
                    <option value="1 Minggu terakhir">1 Minggu terakhir</option>
                    <option value="> 2 Minggu (Kronis)">&gt; 2 Minggu (Kronis)</option>
                  </select>
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    expand_more
                  </span>
                </div>
              </label>
            </div>

            {/* Section 3: Vital Signs */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-on-surface-variant flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    monitoring
                  </span>
                  <span>Tanda Vital (Opsional)</span>
                </span>
                <span className="text-primary font-medium flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">sync</span>
                  <span>Status sinkronisasi lokal</span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="bg-surface-container-low p-3 rounded-lg border border-outline-variant/20 flex flex-col">
                  <span className="text-[11px] text-on-surface-variant">Suhu (°C)</span>
                  <input
                    type="text"
                    value={temperature}
                    onChange={(e) => setTemperature(e.target.value)}
                    className="w-full bg-transparent font-display text-lg font-bold text-on-surface tabular-nums focus:outline-none mt-1"
                  />
                  <span className="text-[11px] text-secondary font-medium mt-0.5">{tempLabel}</span>
                </div>

                <div className="bg-surface-container-low p-3 rounded-lg border border-outline-variant/20 flex flex-col">
                  <span className="text-[11px] text-on-surface-variant">Tensi (mmHg)</span>
                  <input
                    type="text"
                    value={bloodPressure}
                    onChange={(e) => setBloodPressure(e.target.value)}
                    className="w-full bg-transparent font-display text-lg font-bold text-on-surface tabular-nums focus:outline-none mt-1"
                  />
                  <span className="text-[11px] text-primary font-medium mt-0.5">Optimal</span>
                </div>

                <div className="bg-surface-container-low p-3 rounded-lg border border-outline-variant/20 flex flex-col">
                  <span className="text-[11px] text-on-surface-variant">Detak (bpm)</span>
                  <input
                    type="text"
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    className="w-full bg-transparent font-display text-lg font-bold text-on-surface tabular-nums focus:outline-none mt-1"
                  />
                  <span className="text-[11px] text-primary font-medium mt-0.5">Normal</span>
                </div>
              </div>
            </div>

            {/* Section 4: Symptom Description & Interactive Chips */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface">Deskripsi Gejala</span>
                <span className="text-on-surface-variant">Maks. 500 kata</span>
              </div>

              <div className="bg-surface-container-low rounded-xl p-3.5 border border-outline-variant/25">
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tuliskan apa yang Anda rasakan..."
                  className="w-full bg-transparent text-sm text-on-surface focus:outline-none resize-none leading-relaxed"
                />
                <div className="flex justify-between items-center pt-2 border-t border-outline-variant/20">
                  <span className="text-xs text-on-surface-variant flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px] text-primary">
                      auto_fix_high
                    </span>
                    <span>Layanan Analisis Siap Digunakan</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleVoiceInput}
                    aria-label="Rekam suara keluhan"
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      isRecording
                        ? "bg-error text-on-error"
                        : "bg-surface-container text-primary hover:bg-primary-fixed"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isRecording ? "stop" : "mic"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 pt-1">
                <span className="text-xs text-on-surface-variant">Gejala tambahan cepat:</span>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 transition-all ${
                          active
                            ? "bg-primary-fixed text-on-primary-fixed font-semibold shadow-xs"
                            : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[14px] text-primary">
                          {active ? "check" : "add"}
                        </span>
                        <span>{tag}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isAnalyzing}
              className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-70 text-on-primary font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.99]"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${
                  isAnalyzing ? "animate-spin" : ""
                }`}
              >
                {isAnalyzing ? "progress_activity" : "ecg_heart"}
              </span>
              <span>
                {isAnalyzing ? "Menganalisis gejala..." : "Analisis Gejala"}
              </span>
            </button>
          </form>
        </section>

        {/* Structured AI Assessment Result Card */}
        <section
          ref={resultRef}
          className="lg:col-span-5 bg-surface-container-lowest rounded-xl border border-outline-variant/25 overflow-hidden"
        >
          <div className="h-1.5 w-full bg-primary/30" />
          <div className="p-5 lg:p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container shrink-0">
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-on-surface">
                    Hasil Skrining Awal
                  </h2>
                  <span className="text-xs text-on-surface-variant tabular-nums">
                    {typeof result.probabilityPercent === "number"
                      ? `Probabilitas Klinis: ${result.probabilityPercent}%`
                      : "Probabilitas belum diukur"}
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-secondary-container text-on-secondary-fixed text-xs font-semibold whitespace-nowrap">
                {result.riskLevel}
              </span>
            </div>

            {/* Diagnostic Summary */}
            <div className="p-3.5 rounded-xl bg-surface-container-low flex flex-col gap-1.5">
              <div className="flex items-center gap-1.5 text-primary">
                <span className="material-symbols-outlined text-[18px]">diagnosis</span>
                <span className="text-xs font-semibold">Diagnosa Diferensial Sementara</span>
              </div>
              <p className="text-sm text-on-surface font-medium leading-relaxed">
                {result.differentialDiagnosis}
              </p>
              {result.summaryNote && (
                <p className="text-xs text-on-surface-variant mt-0.5">{result.summaryNote}</p>
              )}
            </div>

            {/* Actionable Next Steps */}
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-on-surface">
                Rekomendasi Langkah Awal:
              </span>
              <ul className="flex flex-col gap-2.5">
                {result.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-full bg-primary-fixed/60 flex items-center justify-center text-primary shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-[15px]">{rec.icon}</span>
                    </span>
                    <span className="text-xs sm:text-sm text-on-surface-variant leading-relaxed">
                      {rec.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Disclaimer */}
            <div className="flex items-start gap-1.5 text-on-surface-variant py-1 border-t border-outline-variant/20 pt-3">
              <span className="material-symbols-outlined text-[15px] mt-0.5 shrink-0">info</span>
              <span className="text-[11px] leading-snug">
                Hasil ini bukan pengganti diagnosa definitif dokter spesialis.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onSaveToRecord(result, category);
                  setSavedToast(true);
                }}
                className="py-2.5 px-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">
                  {savedToast ? "check_circle" : "bookmark_add"}
                </span>
                <span>{savedToast ? "Tersimpan" : "Simpan ke Rekam"}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onConsultDoctor(
                    `Hasil Skrining (${category}, Suhu ${temperature}°C): ${result.differentialDiagnosis}. Keluhan: ${description}`
                  )
                }
                className="py-2.5 px-3 rounded-xl bg-primary text-on-primary hover:bg-primary-container text-xs font-semibold flex items-center justify-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[18px]">video_call</span>
                <span>Konsultasi Dokter</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
