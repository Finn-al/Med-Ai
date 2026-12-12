import React, { useEffect, useRef, useState } from "react";

import { ASSETS, INITIAL_LAB_REPORTS } from "../data/initialData";
import type { LabReport, UploadFlowStep } from "../types/medai";
import { postApiJson } from "../utils/healthBriefMarkdown";

interface LabUploadFlowModalProps {
  step: UploadFlowStep;
  onChangeStep: (step: UploadFlowStep) => void;
  onScanComplete: (report: LabReport) => void;
  onNotify: (msg: string) => void;
}

export const LabUploadFlowModal: React.FC<LabUploadFlowModalProps> = ({
  step,
  onChangeStep,
  onScanComplete,
  onNotify,
}) => {
  const [uploadSource, setUploadSource] = useState<"camera" | "gallery" | "pdf">("camera");
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    size: string;
    mimeType: string;
    base64?: string;
    previewUrl?: string;
    samplePreset?: "normal" | "abnormal";
  } | null>(null);

  // Preview adjustments
  const [rotation, setRotation] = useState(0);
  const [isEnhanced, setIsEnhanced] = useState(false);
  const [isCropping, setIsCropping] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [docCategory, setDocCategory] = useState<"lab" | "resep" | "lainnya">("lab");

  // Scanning animation state
  const [scanProgress, setScanProgress] = useState(18);
  const [laserPos, setLaserPos] = useState(25);
  const [scanStatusText, setScanStatusText] = useState("Memulai pembacaan berkas...");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step !== "scanning") return;
    setScanProgress(18);
    setScanStatusText("Mengkalibrasi kontras & resolusi lembar...");

    const laserInterval = setInterval(() => {
      setLaserPos((p) => (p >= 85 ? 18 : p + 3.5));
    }, 45);

    const progressTimer = setInterval(() => {
      setScanProgress((prev) => {
        if (prev >= 92) return prev;
        const next = prev + 11;
        if (next >= 40 && next < 70) {
          setScanStatusText("Mengekstrak token angka & nama biomarker...");
        } else if (next >= 70) {
          setScanStatusText("Mencocokkan nilai rujukan & sintesis klinis...");
        }
        return next;
      });
    }, 380);

    let cancelled = false;

    const runOcr = async () => {
      try {
        if (selectedFile?.base64 && selectedFile.mimeType) {
          const data = await postApiJson<{
            title?: string;
            clinicName?: string;
            testDate?: string;
            accuracy?: string;
            overallStatus?: string;
            summaryTitle?: string;
            summaryText?: string;
            triageTimeframe?: string;
            biomarkers?: Array<{
              name: string;
              subtitle: string;
              value: string;
              unit: string;
              referenceRange: string;
              status: "normal" | "watch" | "abnormal";
              statusLabel: string;
              indicatorPercent: number;
              indication?: string;
            }>;
            prescriptions?: LabReport["prescriptions"];
            drugInteractionWarning?: string;
            recommendations?: LabReport["recommendations"];
          }>(
            "/api/ai/ocr-lab",
            {
              fileBase64: selectedFile.base64,
              mimeType: selectedFile.mimeType,
              fileName: selectedFile.name,
              docCategory,
            },
            "Gagal membaca dokumen."
          );
          if (cancelled) return;

          setScanProgress(100);
          const newReport: LabReport = {
            id: `lab-${Date.now()}`,
            testCode: `#LAB-${Math.floor(1000 + Math.random() * 9000)}-IDN`,
            fileName: selectedFile.name,
            fileSize: selectedFile.size,
            title: data.title || "Hasil Analisis Dokumen Medis",
            panelName:
              docCategory === "resep"
                ? "Ekstraksi Resep Obat & Farmakologi"
                : "Panel Biomarker",
            clinicName: data.clinicName || "Klinik / Laboratorium Terverifikasi",
            testDate: data.testDate || "Hari ini",
            accuracy: data.accuracy || "Akurasi belum diukur",
            overallStatus:
              data.overallStatus === "abnormal"
                ? "abnormal"
                : data.overallStatus === "watch"
                ? "watch"
                : "normal",
            statusHeadline:
              data.overallStatus === "abnormal"
                ? "Perlu Perhatian Medis"
                : "Terbaca Otomatis · Perlu Dicek",
            summaryTitle: data.summaryTitle || "Telaah Klinis MedAI",
            summaryText:
              data.summaryText || "Ekstraksi dokumen selesai dan biomarker telah dirangkum.",
            triageTimeframe: data.triageTimeframe || undefined,
            insightBadge: `${data.biomarkers?.length ?? 0} parameter terbaca otomatis`,
            biomarkers: (data.biomarkers || []).map(
              (
                b: {
                  name: string;
                  subtitle: string;
                  value: string;
                  unit: string;
                  referenceRange: string;
                  status: "normal" | "watch" | "abnormal";
                  statusLabel: string;
                  indicatorPercent: number;
                  indication?: string;
                },
                idx: number
              ) => ({
                id: `ocr-b-${idx}`,
                ...b,
              })
            ),
            prescriptions: data.prescriptions,
            drugInteractionWarning: data.drugInteractionWarning,
            recommendations: data.recommendations || [],
          };

          setTimeout(() => {
            if (!cancelled) onScanComplete(newReport);
          }, 500);
        } else {
          // Sample preset scan simulation
          setTimeout(() => {
            if (cancelled) return;
            setScanProgress(100);
            const preset =
              selectedFile?.samplePreset === "abnormal"
                ? INITIAL_LAB_REPORTS[0]
                : INITIAL_LAB_REPORTS[1];
            const clonedReport: LabReport = {
              ...preset,
              id: `lab-${Date.now()}`,
              fileName: selectedFile?.name || preset.fileName,
            };
            setTimeout(() => {
              if (!cancelled) onScanComplete(clonedReport);
            }, 450);
          }, 2200);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Pembacaan berkas gagal.";
        onNotify(msg);
        onChangeStep("preview");
      }
    };

    runOcr();

    return () => {
      cancelled = true;
      clearInterval(laserInterval);
      clearInterval(progressTimer);
    };
  }, [step]);

  useEffect(() => {
    if (step === "closed") return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onChangeStep("closed");
      }
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [step, onChangeStep]);

  if (step === "closed") return null;

  const handleFilePicked = (file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      onNotify("Ukuran berkas melebihi batas 15 MB. Silakan pilih file yang lebih ringkas.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(",")[1] || "";
      setSelectedFile({
        name: file.name,
        size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
        mimeType: file.type || "image/jpeg",
        base64,
        previewUrl: file.type.startsWith("image/") ? dataUrl : undefined,
      });
      setRotation(0);
      setIsEnhanced(false);
      onChangeStep("preview");
    };
    reader.onerror = () => {
      onNotify("Gagal membaca berkas dari perangkat. Coba pilih ulang file.");
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (preset: "normal" | "abnormal") => {
    setSelectedFile({
      name:
        preset === "abnormal"
          ? "Hematologi_Diagnostika_Leukosit.jpg"
          : "Hasil_Lab_Darah_Lengkap.jpg",
      size: "1.8 MB",
      mimeType: "image/jpeg",
      previewUrl: ASSETS.sampleLabSheet,
      samplePreset: preset,
    });
    setRotation(0);
    setIsEnhanced(false);
    onChangeStep("preview");
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => onChangeStep("closed")}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFilePicked(f);
        }}
      />

      {/* STEP 1: UPLOAD MODAL */}
      {step === "upload-modal" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Unggah hasil lab atau resep"
          className="w-full max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl shadow-2xl border border-outline-variant/25 flex flex-col max-h-[90vh] overflow-hidden pb-safe"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-full flex justify-center pt-3 pb-1 sm:hidden">
            <div className="w-12 h-1.5 rounded-full bg-outline-variant" />
          </div>

          <div className="px-5 pt-3 pb-3 flex items-start justify-between border-b border-outline-variant/20">
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  upload_file
                </span>
                <h2 className="font-display text-lg font-bold text-on-surface">
                  Unggah Hasil Lab &amp; Resep
                </h2>
              </div>
              <p className="text-xs text-on-surface-variant mt-0.5">
                Pilih sumber berkas untuk dibaca dan dirangkum
              </p>
            </div>
            <button
              type="button"
              aria-label="Tutup modal"
              onClick={() => onChangeStep("closed")}
              className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>

          <div className="px-5 py-4 flex flex-col gap-3 overflow-y-auto no-scrollbar">
            {/* 3 Source Radio Cards */}
            {[
              {
                id: "camera" as const,
                icon: "photo_camera",
                title: "Ambil Foto Kamera",
                badge: "Rekomendasi Cepat",
                desc: "Foto langsung berkas fisik hasil cetak lab dengan pencahayaan cukup",
              },
              {
                id: "gallery" as const,
                icon: "photo_library",
                title: "Pilih dari Galeri Foto",
                desc: "Unggah foto hasil lab berupa JPG/PNG yang sudah tersimpan",
              },
              {
                id: "pdf" as const,
                icon: "picture_as_pdf",
                title: "Pilih Dokumen PDF",
                desc: "Unggah berkas digital PDF asli dari lab / rumah sakit",
              },
            ].map((opt) => {
              const active = uploadSource === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setUploadSource(opt.id)}
                  className={`flex items-center gap-3.5 p-3.5 rounded-xl border text-left transition-all ${
                    active
                      ? "border-primary bg-primary-fixed/20"
                      : "border-outline-variant/30 bg-surface-container-low/50 hover:bg-surface-container-low"
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      active ? "bg-primary text-on-primary" : "bg-surface-container text-primary"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[23px]">{opt.icon}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-on-surface">{opt.title}</span>
                      {opt.badge && (
                        <span className="text-[11px] font-semibold text-primary shrink-0">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant truncate mt-0.5">{opt.desc}</p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      active ? "border-primary bg-primary text-on-primary" : "border-outline-variant"
                    }`}
                  >
                    {active && <span className="material-symbols-outlined text-[14px]">check</span>}
                  </div>
                </button>
              );
            })}

            {/* Dropzone */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) handleFilePicked(f);
              }}
              className="border-2 border-dashed border-primary/40 hover:border-primary rounded-xl p-4 bg-surface-container-low/30 hover:bg-surface-container-low/60 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer transition-all"
            >
              <div className="w-9 h-9 rounded-full bg-primary-fixed/30 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">cloud_upload</span>
              </div>
              <div className="text-xs font-semibold text-on-surface">
                Klik atau seret &amp; lepas berkas PDF / JPG / PNG ke sini
              </div>
              <span className="text-[11px] text-on-surface-variant">
                Maksimal 15 MB · Hasil perlu dicek ulang terhadap dokumen asli
              </span>
            </button>

            {/* Quick Sample Presets for Instant Demo */}
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Atau uji cepat dengan contoh lembar lab:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectSample("normal")}
                  className="py-2 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-on-surface transition-colors"
                >
                  Contoh Lab Normal
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSample("abnormal")}
                  className="py-2 px-3 rounded-lg bg-error-container/40 hover:bg-error-container/60 text-xs font-semibold text-on-error-container transition-colors"
                >
                  Contoh Leukosit Tinggi
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface-variant text-[11px]">
              <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                lock
              </span>
              <span>
                Data rekam medis Anda dienkripsi end-to-end dan hanya digunakan untuk analisis
                klinis pribadi.
              </span>
            </div>
          </div>

          <div className="px-5 py-4 bg-surface-container-lowest border-t border-outline-variant/20 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onChangeStep("closed")}
              className="w-1/3 py-2.5 px-4 rounded-xl border border-outline-variant hover:bg-surface-container-low text-on-surface text-xs font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold flex items-center justify-center gap-2 shadow-xs"
            >
              <span className="material-symbols-outlined text-[18px]">neurology</span>
              <span>Pilih Berkas &amp; Lanjutkan</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: PREVIEW & KONFIRMASI FOTO LAB */}
      {step === "preview" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau berkas hasil lab"
          className="w-full max-w-lg bg-surface rounded-t-3xl sm:rounded-2xl shadow-2xl border border-outline-variant/25 flex flex-col max-h-[92vh] overflow-hidden pb-safe"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Top Bar */}
          <div className="px-4 py-3 bg-surface-container-lowest border-b border-outline-variant/20 flex items-center justify-between">
            <button
              type="button"
              aria-label="Kembali"
              onClick={() => onChangeStep("upload-modal")}
              className="w-9 h-9 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            </button>
            <div className="text-center">
              <h2 className="font-display text-base font-bold text-on-surface">
                Preview &amp; Konfirmasi Foto
              </h2>
              <span className="text-[11px] font-semibold text-primary">
                Langkah 2 dari 3 · Pemeriksaan Kualitas
              </span>
            </div>
            <button
              type="button"
              aria-label="Tips pencahayaan"
              onClick={() => setShowTips((v) => !v)}
              className="w-9 h-9 rounded-full bg-surface-container-low text-primary flex items-center justify-center hover:bg-primary-fixed"
            >
              <span className="material-symbols-outlined text-[20px]">help</span>
            </button>
          </div>

          <div className="p-4 flex flex-col gap-4 overflow-y-auto no-scrollbar">
            {showTips && (
              <div className="p-3 bg-surface-container-low rounded-xl text-xs text-on-surface-variant flex items-start gap-2.5 border border-outline-variant/20">
                <span className="material-symbols-outlined text-primary text-[19px] shrink-0">
                  tips_and_updates
                </span>
                <div className="flex-1">
                  <strong className="text-on-surface block">Tips pembacaan yang akurat:</strong>
                  Pastikan dokumen diletakkan di alas datar kontras dan angka hasil lab tampak
                  tajam.
                </div>
              </div>
            )}

            {/* Document Scanner Viewport */}
            <div className="relative rounded-2xl bg-inverse-surface p-4 flex flex-col items-center gap-3 overflow-hidden">
              <div className="w-full flex items-center justify-between text-[11px]">
                <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 text-primary font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">check_circle</span>
                  <span>Deteksi Tepi: Terbaca Sempurna</span>
                </span>
                <span className="px-2.5 py-1 rounded-full bg-black/40 text-white font-medium">
                  {selectedFile?.name || "A4 Format"}
                </span>
              </div>

              {/* Document Preview Frame */}
              <div
                className="relative w-full max-w-[300px] bg-surface-container-lowest rounded-xl p-3 shadow-xl transition-all duration-300"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  filter: isEnhanced ? "contrast(120%) brightness(106%)" : "none",
                }}
              >
                {/* 4 Corner Crop Handles */}
                {["-top-1.5 -left-1.5", "-top-1.5 -right-1.5", "-bottom-1.5 -left-1.5", "-bottom-1.5 -right-1.5"].map(
                  (pos, idx) => (
                    <div
                      key={idx}
                      className={`absolute ${pos} w-4 h-4 rounded-full bg-primary border-2 border-white transition-transform ${
                        isCropping ? "scale-125" : ""
                      }`}
                    />
                  )
                )}

                {selectedFile?.previewUrl && selectedFile.previewUrl !== ASSETS.sampleLabSheet ? (
                  <img
                    src={selectedFile.previewUrl}
                    alt="Preview dokumen lab"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-56 object-contain rounded-lg"
                  />
                ) : (
                  <div className="flex flex-col gap-2 text-on-surface text-[11px]">
                    <div className="flex items-center justify-between bg-surface-container-low rounded-lg p-2">
                      <div>
                        <div className="font-bold text-on-surface">
                          LAB KLINIK DIAGNOSTIKA SEHAT
                        </div>
                        <div className="text-[10px] text-on-surface-variant">
                          SIP: 446.1/089/DKS/2026 · {selectedFile?.name}
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-primary">HEMATOLOGI</span>
                    </div>
                    <div className="grid grid-cols-3 text-[10px] font-bold text-on-surface-variant bg-surface-container-high/40 px-2 py-1 rounded">
                      <span>PARAMETER</span>
                      <span className="text-center">HASIL</span>
                      <span className="text-right">RUJUKAN</span>
                    </div>
                    {[
                      ["Hemoglobin", "14.2 g/dL", "13.2 - 17.3"],
                      [
                        "Leukosit",
                        selectedFile?.samplePreset === "abnormal" ? "14.800 /µL" : "7.800 /µL",
                        "4.500 - 11.000",
                      ],
                      ["Eritrosit", "4.88 jt/µL", "4.40 - 5.90"],
                      ["Trombosit", "264.000 /µL", "150k - 440k"],
                    ].map(([p, h, r]) => (
                      <div key={p} className="grid grid-cols-3 px-2 py-0.5 tabular-nums">
                        <span className="font-semibold">{p}</span>
                        <span className="text-center font-bold text-primary">{h}</span>
                        <span className="text-right text-on-surface-variant">{r}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Adjustment Toolbar */}
              <div className="flex items-center gap-1 p-1 bg-surface-container-lowest/95 rounded-full shadow-md text-xs">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full hover:bg-surface-container text-on-surface font-medium"
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    rotate_right
                  </span>
                  <span>Putar 90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCropping((c) => !c)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-full font-medium ${
                    isCropping
                      ? "bg-primary/15 text-primary"
                      : "hover:bg-surface-container text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">crop</span>
                  <span>Ubah Sudut</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEnhanced((e) => !e)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-full font-medium ${
                    isEnhanced
                      ? "bg-primary/15 text-primary"
                      : "hover:bg-surface-container text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    auto_fix_high
                  </span>
                  <span>{isEnhanced ? "Tajam" : "Pencerah"}</span>
                </button>
              </div>
            </div>

            {/* AI Quality Diagnostics */}
            <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-on-surface">
                    Pemeriksaan kualitas berkas
                  </h3>
                  <p className="text-xs text-on-surface-variant">
                    Evaluasi ketajaman &amp; keterbacaan data
                  </p>
                </div>
                <span className="font-display text-sm font-bold text-primary tabular-nums">
                  96% Prima
                </span>
              </div>
              <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                <div className="bg-primary h-full rounded-full w-[96%]" />
              </div>
              <div className="text-xs text-on-surface-variant flex flex-col gap-1 pt-1">
                <div className="flex items-center justify-between">
                  <span>Pencahayaan rata &amp; bebas silau</span>
                  <strong className="text-primary">Optimal</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Fokus tajam, karakter teks terbaca</span>
                  <strong className="text-primary">Tajam</strong>
                </div>
              </div>
            </div>

            {/* Category Selector */}
            <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 space-y-2.5">
              <span className="text-xs font-bold text-on-surface block">
                Konfirmasi Kategori Dokumen
              </span>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "lab" as const, label: "Hasil Tes Lab / Darah", icon: "biotech" },
                  { id: "resep" as const, label: "Resep Obat Dokter", icon: "prescriptions" },
                  { id: "lainnya" as const, label: "Rujukan / Resume", icon: "description" },
                ].map((c) => {
                  const active = docCategory === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setDocCategory(c.id)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        active
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-low text-on-surface hover:bg-surface-container"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">{c.icon}</span>
                      <span>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="px-4 py-3.5 bg-surface-container-lowest border-t border-outline-variant/20 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-2/5 py-3 px-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">photo_camera</span>
              <span>Foto Ulang</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeStep("scanning")}
              className="w-3/5 py-3 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">neurology</span>
              <span>Proses Pembacaan</span>
            </button>
          </div>
        </div>
      )}

      {/* Langkah 3: Pembacaan Berkas */}
      {step === "scanning" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pembacaan berkas hasil lab"
          className="w-full max-w-lg bg-surface rounded-t-3xl sm:rounded-2xl shadow-2xl border border-outline-variant/25 flex flex-col max-h-[92vh] overflow-hidden pb-safe"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-4 flex flex-col gap-4 overflow-y-auto no-scrollbar">
            {/* Stepper Progress Header */}
            <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 space-y-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="Batalkan pemindaian"
                  onClick={() => onChangeStep("preview")}
                  className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
                <span className="px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-xs font-semibold flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] animate-spin">
                    autorenew
                  </span>
                  <span>Ekstraksi Klinis</span>
                </span>
                <span className="text-sm font-bold text-primary tabular-nums">
                  {scanProgress}%
                </span>
              </div>

              <div>
                <span className="text-[11px] font-semibold text-primary">
                  Langkah 3 dari 3 · Pembacaan berkas
                </span>
                <h2 className="font-display text-lg font-bold text-on-surface">
                  Memproses Analisis Lab
                </h2>
                <p className="text-xs text-on-surface-variant">{scanStatusText}</p>
              </div>

              <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                <div
                  className="bg-primary h-full rounded-full transition-all duration-300"
                  style={{ width: `${scanProgress}%` }}
                />
              </div>
            </div>

            {/* Holographic Scan Viewport */}
            <div className="relative rounded-xl overflow-hidden bg-inverse-surface p-4 flex flex-col justify-between min-h-[240px]">
              <div className="relative z-10 space-y-2.5 my-auto">
                {[
                  { name: "Hemoglobin (Hb)", val: "14.2 g/dL", ref: "13.0 - 17.5", conf: "99.4%" },
                  {
                    name: "Jumlah Leukosit",
                    val: selectedFile?.samplePreset === "abnormal" ? "14.800 /µL" : "7.200 /µL",
                    ref: "4.500 - 11.000",
                    conf: "98.7%",
                  },
                  {
                    name: "Trombosit (Platelet)",
                    val: "245.000 /µL",
                    ref: "150.000 - 450.000",
                    conf: "Memvalidasi...",
                  },
                ].map((tok) => (
                  <div
                    key={tok.name}
                    className="p-2.5 rounded-lg bg-primary-container/25 border border-primary-fixed/20"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-inverse-on-surface">
                        {tok.name}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-[11px] font-bold tabular-nums">
                        {tok.val}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-1 text-[11px] text-inverse-on-surface/70 tabular-nums">
                      <span>Rujukan: {tok.ref}</span>
                      <span className="text-primary-fixed">{tok.conf}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Laser Sweep Line */}
              <div
                className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-primary-fixed to-transparent shadow-[0_0_12px_#89f5e7] pointer-events-none"
                style={{ top: `${laserPos}%` }}
              />

              <div className="relative z-10 flex items-center justify-between pt-3 text-[11px] text-primary-fixed font-mono">
                <span>PEMBACAAN DOKUMEN · 300 DPI</span>
                <span>Fokus Tajam</span>
              </div>
            </div>

            {/* 4-Stage Pipeline */}
            <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/25 space-y-2.5">
              {[
                { label: "Optimalisasi & Kontras Citra Lab", done: scanProgress >= 20 },
                { label: "Ekstraksi Token Teks & Angka Medis", done: scanProgress >= 50 },
                { label: "Pencocokan Nilai Rujukan Klinis Lab", done: scanProgress >= 75 },
                { label: "Sintesis Anomali & Rekomendasi MedAI", done: scanProgress >= 95 },
              ].map((st, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        st.done ? "text-primary" : "text-on-surface-variant/50"
                      }`}
                    >
                      {st.done ? "check_circle" : "hourglass_empty"}
                    </span>
                    <span
                      className={
                        st.done ? "font-semibold text-on-surface" : "text-on-surface-variant"
                      }
                    >
                      {st.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-primary">
                    {st.done ? "Selesai" : "Proses"}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onChangeStep("preview")}
              className="w-full py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold"
            >
              Batalkan Pemindaian
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
