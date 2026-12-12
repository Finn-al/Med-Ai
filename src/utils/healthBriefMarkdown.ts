import type { HabitItem, LabReport, PersonalHealthBriefState } from "../types/medai";

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below when Clipboard API is restricted in embedded iframes
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function postApiJson<T>(
  url: string,
  payload: unknown,
  fallbackError: string
): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const raw = await res.text();
  let parsed: Record<string, unknown> = {};
  if (raw) {
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new Error(res.ok ? fallbackError : `${fallbackError} (HTTP ${res.status})`);
    }
  }
  if (!res.ok) {
    const msg = typeof parsed.error === "string" && parsed.error ? parsed.error : fallbackError;
    throw new Error(msg);
  }
  return parsed as T;
}

export function buildHealthBriefMarkdown(params: {
  brief: PersonalHealthBriefState;
  labReports: LabReport[];
  habits: HabitItem[];
  hydrationLiters: number;
  medReminderTaken: boolean;
}): string {
  const { brief, labReports, habits, hydrationLiters, medReminderTaken } = params;

  const takenMeds = habits.filter((h) => h.completed).map((h) => h.name);
  const pendingMeds = habits.filter((h) => !h.completed).map((h) => h.name);

  const labLines = labReports.map((lab) => {
    const keyBiomarkers = lab.biomarkers
      .filter((b) => b.status !== "normal")
      .map((b) => `${b.name}: ${b.value} ${b.unit} (${b.statusLabel})`);
    const detail =
      keyBiomarkers.length > 0
        ? keyBiomarkers.join("; ")
        : `${lab.biomarkers.length} parameter dalam batas normal`;
    return `- **${lab.title}** (${lab.testCode}, ${lab.clinicName}, ${lab.testDate}): ${detail}`;
  });

  const questionLines = brief.questions.map(
    (q, idx) =>
      `${idx + 1}. [${q.checked ? "x" : " "}] **(${q.priority}) ${q.question}**\n   - *Alasan relevan:* ${q.reason}`
  );

  return [
    `# Personal Health Brief MedAI`,
    ``,
    `**Pasien:** Amanda Putri (29 Tahun · Gol. O+)`,
    `**Diperbarui:** ${brief.lastUpdated}`,
    `**Mode:** ${brief.consultationMode ? "Mode Konsultasi Aktif" : "Persiapan Konsultasi"}`,
    ``,
    `---`,
    ``,
    `## 1. Keluhan Utama & Linimasa`,
    `- **Keluhan Utama:** ${brief.mainComplaint}`,
    `- **Linimasa:** ${brief.timeline}`,
    ``,
    `## 2. Gejala Penyerta & Pemicu`,
    `### Gejala Penyerta`,
    ...brief.accompanyingSymptoms.map((s) => `- ${s}`),
    ``,
    `### Pemicu yang Teridentifikasi`,
    ...brief.triggers.map((t) => `- ${t}`),
    ``,
    `## 3. Hal yang Sudah Dilakukan, Obat & Hasil Lab Terkait`,
    `- **Tindakan Mandiri:** ${brief.actionsTakenNotes}`,
    `- **Hidrasi Hari Ini:** ${hydrationLiters.toFixed(2)} L / 2.50 L`,
    `- **Pengingat Suplemen Siang (Vitamin D3 + Omega-3):** ${
      medReminderTaken ? "Sudah diminum" : "Belum ditandai"
    }`,
    `- **Obat/Suplemen Sudah Diminum:** ${
      takenMeds.length > 0 ? takenMeds.join(", ") : "Belum ada"
    }`,
    `- **Obat Berikutnya / Bila Perlu:** ${
      pendingMeds.length > 0 ? pendingMeds.join(", ") : "Tidak ada"
    }`,
    ``,
    `### Hasil Lab Terkait`,
    ...labLines,
    ``,
    `## 4. Daftar Pertanyaan Prioritas untuk Dokter`,
    ...questionLines,
    ``,
    `## 5. Catatan Arahan Dokter (Saat Konsultasi)`,
    brief.doctorNotes.trim()
      ? brief.doctorNotes.trim()
      : "_Belum ada catatan arahan dokter yang diisi._",
    ``,
    `---`,
    ``,
    `> **Catatan Batas Peran:** MedAI dan ringkasan Personal Health Brief ini membantu persiapan konsultasi serta pencatatan kesehatan personal. Ringkasan ini bukan pengganti diagnosis, terapi, atau keputusan medis dari dokter atau tenaga kesehatan berlisensi.`,
    ``,
  ].join("\n");
}
