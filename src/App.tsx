import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ConsultationView } from "./components/ConsultationView";
import { DashboardView } from "./components/DashboardView";
import { HeaderAndNav } from "./components/HeaderAndNav";
import { LabDetailView } from "./components/LabDetailView";
import { LabUploadFlowModal } from "./components/LabUploadFlowModal";
import { PersonalHealthBriefView } from "./components/PersonalHealthBriefView";
import { PrototypePage } from "./components/PrototypePage";
import { ScheduleView } from "./components/ScheduleView";
import { ScreeningView } from "./components/ScreeningView";
import type {
  AgendaItem,
  AppTab,
  ChatMessage,
  HabitItem,
  LabReport,
  MainPage,
  PersonalHealthBriefState,
  ScreeningResult,
  UploadFlowStep,
} from "./types/medai";
import {
  buildHealthBriefMarkdown,
  copyTextToClipboard,
  downloadTextFile,
  postApiJson,
} from "./utils/healthBriefMarkdown";

const STORAGE_KEY = "medai_workspace_state_v3";

const EMPTY_LAB_REPORTS: LabReport[] = [];
const EMPTY_AGENDAS: AgendaItem[] = [];
const EMPTY_HABITS: HabitItem[] = [];
const EMPTY_MESSAGES: ChatMessage[] = [];
const EMPTY_HEALTH_BRIEF: PersonalHealthBriefState = {
  mainComplaint: "",
  timeline: "",
  accompanyingSymptoms: [],
  triggers: [],
  actionsTakenNotes: "",
  questions: [],
  doctorNotes: "",
  consultationMode: false,
  lastUpdated: "Belum ada data",
};
const EMPTY_LAB_REPORT: LabReport = {
  id: "",
  testCode: "",
  fileName: "",
  fileSize: "",
  title: "Belum ada hasil lab",
  panelName: "",
  clinicName: "",
  testDate: "",
  accuracy: "",
  overallStatus: "normal",
  statusHeadline: "Belum ada data",
  summaryTitle: "",
  summaryText: "",
  insightBadge: "Unggah hasil lab untuk mulai",
  biomarkers: [],
  recommendations: [],
};

interface AuthUser {
  id: string;
  name: string;
  email: string;
}

function loadStoredState<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY}:${key}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(fallback)) {
      return Array.isArray(parsed) && parsed.length > 0 ? (parsed as T) : fallback;
    }
    if (fallback && typeof fallback === "object") {
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? ({ ...fallback, ...(parsed as Record<string, unknown>) } as T)
        : fallback;
    }
    return typeof parsed === typeof fallback ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

const VALID_TABS: AppTab[] = [
  "ai-workspace",
  "health-brief",
  "ai-consultation",
  "skrining",
  "jadwal",
  "lab-detail",
];

function getInitialRoute(): { page: MainPage; tab: AppTab } {
  try {
    const hash = window.location.hash.replace(/^#/, "");
    if (hash.startsWith("project")) {
      const maybeTab = hash.split("/")[1] as AppTab | undefined;
      return {
        page: "project",
        tab: maybeTab && VALID_TABS.includes(maybeTab) ? maybeTab : "ai-workspace",
      };
    }
    if (hash === "prototipe") {
      return { page: "prototipe", tab: "ai-workspace" };
    }
  } catch {
    // Ignore hash read issues
  }
  return {
    page: loadStoredState<MainPage>("mainPage", "prototipe"),
    tab: loadStoredState<AppTab>("activeTab", "ai-workspace"),
  };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [mainPage, setMainPage] = useState<MainPage>(initialRoute.page);
  const [activeTab, setActiveTab] = useState<AppTab>(initialRoute.tab);
  const [isDark, setIsDark] = useState<boolean>(() => loadStoredState("isDark", false));
  const [uploadStep, setUploadStep] = useState<UploadFlowStep>("closed");

  const [labReports, setLabReports] = useState<LabReport[]>(() =>
    loadStoredState("labReports", EMPTY_LAB_REPORTS)
  );
  const [selectedLabId, setSelectedLabId] = useState<string>("");

  const [hydrationLiters, setHydrationLiters] = useState<number>(() =>
    loadStoredState("hydrationLiters", 0)
  );
  const [medReminderTaken, setMedReminderTaken] = useState<boolean>(() =>
    loadStoredState("medReminderTaken", false)
  );

  const [agendas, setAgendas] = useState<AgendaItem[]>(() =>
    loadStoredState("agendas", EMPTY_AGENDAS)
  );
  const [habits, setHabits] = useState<HabitItem[]>(() =>
    loadStoredState("habits", EMPTY_HABITS)
  );

  const [healthBrief, setHealthBrief] = useState<PersonalHealthBriefState>(() =>
    loadStoredState("healthBrief", EMPTY_HEALTH_BRIEF)
  );

  const [consultMode, setConsultMode] = useState<"live" | "lab-followup">("live");
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>(() =>
    loadStoredState("liveMessages", EMPTY_MESSAGES)
  );
  const [labMessages, setLabMessages] = useState<ChatMessage[]>(() =>
    loadStoredState("labMessages", EMPTY_MESSAGES)
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register" | "profile">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try {
      window.localStorage.setItem(`${STORAGE_KEY}:isDark`, JSON.stringify(isDark));
    } catch {
      // Ignore storage quota errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(`${STORAGE_KEY}:mainPage`, JSON.stringify(mainPage));
      window.localStorage.setItem(`${STORAGE_KEY}:activeTab`, JSON.stringify(activeTab));
      const nextHash = mainPage === "prototipe" ? "#prototipe" : `#project/${activeTab}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, "", nextHash);
      }
      window.localStorage.setItem(`${STORAGE_KEY}:labReports`, JSON.stringify(labReports));
      window.localStorage.setItem(`${STORAGE_KEY}:hydrationLiters`, JSON.stringify(hydrationLiters));
      window.localStorage.setItem(`${STORAGE_KEY}:medReminderTaken`, JSON.stringify(medReminderTaken));
      window.localStorage.setItem(`${STORAGE_KEY}:agendas`, JSON.stringify(agendas));
      window.localStorage.setItem(`${STORAGE_KEY}:habits`, JSON.stringify(habits));
      window.localStorage.setItem(`${STORAGE_KEY}:healthBrief`, JSON.stringify(healthBrief));
      window.localStorage.setItem(`${STORAGE_KEY}:liveMessages`, JSON.stringify(liveMessages));
      window.localStorage.setItem(`${STORAGE_KEY}:labMessages`, JSON.stringify(labMessages));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    mainPage,
    activeTab,
    labReports,
    hydrationLiters,
    medReminderTaken,
    agendas,
    habits,
    healthBrief,
    liveMessages,
    labMessages,
  ]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((res) => res.json())
      .then((data: { user: AuthUser | null }) => {
        if (!cancelled) setAuthUser(data.user);
      })
      .catch(() => {
        if (!cancelled) setAuthUser(null);
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    let cancelled = false;
    fetch("/api/health/state", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Gagal memuat rekam kesehatan"))))
      .then((data: { state: Record<string, unknown> }) => {
        if (cancelled) return;
        const state = data.state;
        if (Array.isArray(state.labReports)) setLabReports(state.labReports as LabReport[]);
        if (Array.isArray(state.agendas)) setAgendas(state.agendas as AgendaItem[]);
        if (Array.isArray(state.habits)) setHabits(state.habits as HabitItem[]);
        if (typeof state.hydrationLiters === "number") setHydrationLiters(state.hydrationLiters);
        if (typeof state.medReminderTaken === "boolean") setMedReminderTaken(state.medReminderTaken);
        if (state.healthBrief && typeof state.healthBrief === "object") {
          setHealthBrief(state.healthBrief as PersonalHealthBriefState);
        }
        if (Array.isArray(state.liveMessages)) setLiveMessages(state.liveMessages as ChatMessage[]);
        if (Array.isArray(state.labMessages)) setLabMessages(state.labMessages as ChatMessage[]);
      })
      .catch((error: unknown) =>
        setToastMessage(error instanceof Error ? error.message : "Gagal memuat rekam kesehatan")
      )
      .finally(() => {
        cancelled = true;
      });
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    const timer = window.setTimeout(() => {
      fetch("/api/health/state", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: {
            labReports,
            agendas,
            habits,
            hydrationLiters,
            medReminderTaken,
            healthBrief,
            liveMessages,
            labMessages,
          },
        }),
      }).catch(() => setToastMessage("Sinkronisasi rekam kesehatan gagal."));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [
    authUser,
    labReports,
    agendas,
    habits,
    hydrationLiters,
    medReminderTaken,
    healthBrief,
    liveMessages,
    labMessages,
  ]);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const handleAuthSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setAuthError("");
    const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: authName,
          email: authEmail,
          password: authPassword,
        }),
      });
      const data = (await res.json()) as { user?: AuthUser; error?: string };
      if (!res.ok) throw new Error(data.error || "Autentikasi gagal.");
      if (!data.user) throw new Error("Respons akun tidak valid.");
      setAuthUser(data.user);
      setAuthPassword("");
      setAuthModalOpen(false);
      setMainPage("project");
      setActiveTab("ai-workspace");
      notify(authMode === "register" ? "Akun MedAI berhasil dibuat" : "Berhasil masuk ke MedAI");
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Autentikasi gagal.");
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setAuthUser(null);
      setAuthModalOpen(false);
      setMainPage("prototipe");
      setActiveTab("ai-workspace");
      notify("Anda telah keluar");
    }
  };

  const handleOpenProject = useCallback((targetTab?: AppTab) => {
    setMainPage("project");
    if (targetTab) {
      setActiveTab(targetTab);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [authUser]);

  const handleSelectMainPage = useCallback((page: MainPage) => {
    setMainPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [authUser]);

  const handleCopyBrief = useCallback(async () => {
    const md = buildHealthBriefMarkdown({
      brief: healthBrief,
      labReports,
      habits,
      hydrationLiters,
      medReminderTaken,
    });
    const ok = await copyTextToClipboard(md);
    notify(
      ok
        ? "Personal Health Brief berhasil disalin ke clipboard"
        : "Gagal menyalin ke clipboard; gunakan tombol Unduh .md"
    );
  }, [healthBrief, labReports, habits, hydrationLiters, medReminderTaken, notify]);

  const handleDownloadBriefMd = useCallback(() => {
    const md = buildHealthBriefMarkdown({
      brief: healthBrief,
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
    notify("Berkas Personal Health Brief (.md) berhasil diunduh");
  }, [healthBrief, labReports, habits, hydrationLiters, medReminderTaken, notify]);

  const handleToggleConsultationModeFromDashboard = useCallback(() => {
    setHealthBrief((prev) => {
      const next = !prev.consultationMode;
      notify(
        next
          ? "Mode Konsultasi diaktifkan. Membuka panel checklist dan catatan dokter"
          : "Mode Konsultasi dimatikan"
      );
      return { ...prev, consultationMode: next };
    });
    setActiveTab("health-brief");
  }, [notify]);

  const handleAddHydration = () => {
    setHydrationLiters((prev) => {
      const next = Math.min(2.5, Math.round((prev + 0.25) * 100) / 100);
      notify(
        next >= 2.5
          ? "Target hidrasi harian 2.5L tercapai!"
          : `Hidrasi ditambahkan (+250ml · Total ${next.toFixed(2)}L)`
      );
      return next;
    });
  };

  const handleToggleMedReminder = () => {
    setMedReminderTaken((prev) => {
      const next = !prev;
      notify(
        next
          ? "Pengingat Vitamin D3 + Omega-3 ditandai sudah diminum"
          : "Status pengingat obat dikembalikan"
      );
      return next;
    });
  };

  const handleToggleHabit = (id: string) => {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const completed = !h.completed;
        notify(
          completed
            ? `${h.name} ditandai sudah diminum`
            : `${h.name} dikembalikan ke daftar tunggu`
        );
        return { ...h, completed };
      })
    );
  };

  const handleAddAgenda = (newAgenda: Omit<AgendaItem, "id">) => {
    const created: AgendaItem = {
      ...newAgenda,
      id: `ag-${Date.now()}`,
    };
    setAgendas((prev) => [created, ...prev]);
    notify(`Jadwal ditambahkan: ${created.title}`);
  };

  const handleAppendMessage = useCallback(
    (mode: "live" | "lab-followup", msg: ChatMessage) => {
      if (mode === "live") {
        setLiveMessages((prev) => [...prev, msg]);
      } else {
        setLabMessages((prev) => [...prev, msg]);
      }
    },
    []
  );

  const triggerLiveConsultWithPrompt = async (promptText: string) => {
    setMainPage("project");
    setConsultMode("live");
    setActiveTab("ai-consultation");

    const trimmed = promptText.trim();
    if (!trimmed) return;

    const nowStr =
      new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB";

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: "user",
      senderName: "Pengguna",
      time: nowStr,
      text: trimmed,
    };

    const updatedHistory = [...liveMessages, userMsg];
    setLiveMessages(updatedHistory);

    try {
      const data = await postApiJson<{
        reply: string;
        urgencyNote?: string;
        actionSteps?: string[];
      }>(
        "/api/ai/chat",
        {
          messages: updatedHistory.map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
          contextMode: "live",
          activeLab: labReports.find((r) => r.id === selectedLabId) ?? labReports[0],
        },
        "Gagal menghubungi layanan konsultasi."
      );
      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: "ai",
        senderName: "Asisten Klinis MedAI",
        time:
          new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB",
        text: data.reply,
        urgencyNote: data.urgencyNote || undefined,
        actionSteps: Array.isArray(data.actionSteps) ? data.actionSteps : undefined,
      };
      setLiveMessages((prev) => [...prev, aiMsg]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Koneksi konsultasi gagal.";
      notify(msg);
    }
  };

  const handleOpenLabDetail = (labId: string) => {
    setMainPage("project");
    setSelectedLabId(labId);
    setActiveTab("lab-detail");
  };

  const handleConsultFinding = (report: LabReport) => {
    setMainPage("project");
    setSelectedLabId(report.id);
    if (report.overallStatus === "abnormal") {
      setConsultMode("lab-followup");
      setActiveTab("ai-consultation");
    } else {
      triggerLiveConsultWithPrompt(
        `Tolong jelaskan hasil lab ${report.title} (${report.testCode}) saya yang baru dianalisis.`
      );
    }
  };

  const handleScheduleSpecialist = (doctorName: string, specialty: string) => {
    const created: AgendaItem = {
      id: `ag-${Date.now()}`,
      category: "doctor",
      categoryLabel: "Telekonsultasi Spesialis",
      dateNumber: 17,
      dateTimeLabel: "17 Des 2026, 10:00 WIB",
      title: `Telekonsultasi ${specialty}`,
      subtitle: "MedAI Telehealth · Video Konsultasi Terenkripsi",
      doctorName,
      doctorInitials: doctorName
        .replace(/^(Dr\.|dr\.)\s*/gi, "")
        .split(" ")
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase(),
      statusBadge: "Terkonfirmasi",
      actionLabel: "Lihat Tiket & Rekomendasi",
      actionType: "ticket",
    };
    setAgendas((prev) => [created, ...prev]);
    notify(`Janji telekonsultasi dengan ${doctorName} ditambahkan ke Jadwal`);
  };

  const handleSaveScreeningToRecord = (result: ScreeningResult, category: string) => {
    const created: AgendaItem = {
      id: `ag-scr-${Date.now()}`,
      category: "screening",
      categoryLabel: `Rekam Skrining · ${category}`,
      dateNumber: 12,
      dateTimeLabel: `12 Des 2026, ${result.timestamp?.includes("WIB") ? result.timestamp : "Hari ini"}`,
      title: `Hasil Skrining: ${result.differentialDiagnosis.slice(0, 56)}${
        result.differentialDiagnosis.length > 56 ? "..." : ""
      }`,
      subtitle: `${result.riskLevel}${typeof result.probabilityPercent === "number" ? ` · Probabilitas ${result.probabilityPercent}%` : ""}`,
      statusBadge: "Tersimpan di EHR",
      actionLabel: "Mulai Evaluasi",
      actionType: "screening",
    };
    setAgendas((prev) => [created, ...prev]);
    setHealthBrief((prev) => ({
      ...prev,
      mainComplaint: `${result.differentialDiagnosis} (${category}, ${result.riskLevel})`,
      timeline: result.summaryNote || prev.timeline,
      lastUpdated: `Diperbarui dari Skrining (${result.timestamp || "Hari ini"})`,
    }));
    notify("Hasil skrining disimpan ke Rekam Medis & Personal Health Brief");
  };

  const handleSaveLabToRecords = (report: LabReport) => {
    const created: AgendaItem = {
      id: `ag-lab-${Date.now()}`,
      category: "doctor",
      categoryLabel: "Rekam Lab Terverifikasi",
      dateNumber: report.testDate.includes("10 Des") ? 10 : 5,
      dateTimeLabel: report.testDate,
      title: `Tindak Lanjut ${report.title} (${report.testCode})`,
      subtitle: report.clinicName,
      statusBadge: report.overallStatus === "abnormal" ? "Perlu Konsultasi" : "Tersimpan",
      actionLabel: "Lihat Hasil Lab",
      actionType: "lab",
      linkedLabId: report.id,
    };
    setAgendas((prev) => [created, ...prev]);
    notify(`Laporan ${report.testCode} disinkronkan ke Rekam Medis & Jadwal`);
  };

  const handleScanComplete = (newReport: LabReport) => {
    setLabReports((prev) => [newReport, ...prev]);
    setSelectedLabId(newReport.id);
    setUploadStep("closed");
    setMainPage("project");
    setActiveTab("lab-detail");

    const flagged = newReport.biomarkers.filter((b) => b.status !== "normal");
    if (flagged.length > 0) {
      setHealthBrief((prev) => ({
        ...prev,
        questions: [
          {
            id: `q-ocr-${Date.now()}`,
            priority: "Tinggi",
            checked: false,
            question: `Pada laporan ${newReport.title}, parameter ${flagged
              .map((b) => `${b.name} (${b.value} ${b.unit})`)
              .join(", ")} berada di luar rentang normal. Tindak lanjut apa yang perlu diprioritaskan?`,
            reason: `Nilai terbaca otomatis dari berkas ${newReport.fileName}; perlu dicek ulang terhadap dokumen asli.`,
          },
          ...prev.questions,
        ],
        lastUpdated: `Tersinkron dengan ${newReport.fileName}`,
      }));
    }

    notify(`Pembacaan selesai: ${newReport.biomarkers.length} parameter biomarker terbaca`);
  };

  const activeLab =
    labReports.find((r) => r.id === selectedLabId) ??
    labReports[0] ??
    EMPTY_LAB_REPORT;

  return (
    <div className="min-h-screen bg-surface text-on-surface font-body antialiased transition-colors duration-200">
      <HeaderAndNav
        mainPage={mainPage}
        onSelectMainPage={handleSelectMainPage}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onOpenUploadModal={() => {
          setMainPage("project");
          setUploadStep("upload-modal");
        }}
        labCount={labReports.length}
        briefQuestionCount={healthBrief.questions.length}
        authName={authUser?.name}
        onOpenAuth={() => {
          setAuthMode(authUser ? "profile" : "login");
          setAuthError("");
          setAuthModalOpen(true);
        }}
      />

      <main
        className={
          mainPage === "prototipe"
            ? "overflow-x-hidden pt-14 lg:pt-16 pb-12 min-h-screen bg-surface"
            : "overflow-x-hidden pt-14 lg:pt-28 pb-20 lg:pb-10 min-h-screen bg-surface"
        }
      >
        <div
          className={
            mainPage === "prototipe"
              ? "max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-10"
              : "max-w-7xl mx-auto px-4 sm:px-6 py-5 lg:py-7"
          }
        >
          {mainPage === "prototipe" ? (
            <PrototypePage onOpenProject={handleOpenProject} />
          ) : (
            <>
              {activeTab === "ai-workspace" && (
                <DashboardView
                  labReports={labReports}
                  hydrationLiters={hydrationLiters}
                  onAddHydration={handleAddHydration}
                  medReminderTaken={medReminderTaken}
                  onToggleMedReminder={handleToggleMedReminder}
                  onOpenUploadModal={() => setUploadStep("upload-modal")}
                  onOpenLabDetail={handleOpenLabDetail}
                  onStartConsultationWithPrompt={triggerLiveConsultWithPrompt}
                  healthBrief={healthBrief}
                  onToggleConsultationMode={handleToggleConsultationModeFromDashboard}
                  onOpenHealthBrief={() => setActiveTab("health-brief")}
                  onCopyBrief={handleCopyBrief}
                  onDownloadBriefMd={handleDownloadBriefMd}
                  onNotify={notify}
                />
              )}

              {activeTab === "health-brief" && (
                <PersonalHealthBriefView
                  brief={healthBrief}
                  onUpdateBrief={setHealthBrief}
                  labReports={labReports}
                  habits={habits}
                  hydrationLiters={hydrationLiters}
                  medReminderTaken={medReminderTaken}
                  onOpenLabDetail={handleOpenLabDetail}
                  onOpenConsultation={() => {
                    setConsultMode("live");
                    setActiveTab("ai-consultation");
                  }}
                  onResetData={() => {
                    setLabReports(EMPTY_LAB_REPORTS);
                    setSelectedLabId("");
                    setHydrationLiters(0);
                    setMedReminderTaken(false);
                    setAgendas(EMPTY_AGENDAS);
                    setHabits(EMPTY_HABITS);
                    setHealthBrief(EMPTY_HEALTH_BRIEF);
                    setLiveMessages(EMPTY_MESSAGES);
                    setLabMessages(EMPTY_MESSAGES);
                    notify("Data sesi dikosongkan");
                  }}
                  onNotify={notify}
                />
              )}

              {activeTab === "ai-consultation" && (
                <ConsultationView
                  mode={consultMode}
                  onChangeMode={setConsultMode}
                  liveMessages={liveMessages}
                  labMessages={labMessages}
                  onAppendMessage={handleAppendMessage}
                  activeLab={activeLab}
                  onOpenUploadModal={() => setUploadStep("upload-modal")}
                  onOpenLabDetail={handleOpenLabDetail}
                  onScheduleTeleconsult={handleScheduleSpecialist}
                  onSaveEhr={(noteTitle) => {
                    setAgendas((prev) => [
                      {
                        id: `ag-ehr-${Date.now()}`,
                        category: "doctor",
                        categoryLabel: "Catatan Konsultasi",
                        dateNumber: 12,
                        dateTimeLabel: "12 Des 2026, Hari Ini",
                        title: noteTitle,
                        subtitle: "Rekam Medis Terstruktur (FHIR R4)",
                        statusBadge: "Tersimpan",
                        actionLabel: "Lihat Tiket & Rekomendasi",
                        actionType: "ticket",
                      },
                      ...prev,
                    ]);
                    notify("Ringkasan konsultasi tersimpan ke Rekam Medis");
                  }}
                  onNotify={notify}
                />
              )}

              {activeTab === "skrining" && (
                <ScreeningView
                  onSaveToRecord={handleSaveScreeningToRecord}
                  onConsultDoctor={(summaryPrompt) => triggerLiveConsultWithPrompt(summaryPrompt)}
                  onNotify={notify}
                />
              )}

              {activeTab === "jadwal" && (
                <ScheduleView
                  agendas={agendas}
                  habits={habits}
                  labReports={labReports}
                  onToggleHabit={handleToggleHabit}
                  onStartScreening={() => setActiveTab("skrining")}
                  onOpenLabDetail={handleOpenLabDetail}
                  onAddAgenda={handleAddAgenda}
                  onNotify={notify}
                />
              )}

              {activeTab === "lab-detail" && (
                <LabDetailView
                  reports={labReports}
                  selectedReportId={selectedLabId}
                  onSelectReport={setSelectedLabId}
                  onBack={() => setActiveTab("ai-workspace")}
                  onConsultFinding={handleConsultFinding}
                  onScheduleSpecialist={handleScheduleSpecialist}
                  onSaveToRecords={handleSaveLabToRecords}
                  onOpenUploadModal={() => setUploadStep("upload-modal")}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </div>
      </main>

      <LabUploadFlowModal
        step={uploadStep}
        onChangeStep={setUploadStep}
        onScanComplete={handleScanComplete}
        onNotify={notify}
      />

      {authModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-inverse-surface/55 backdrop-blur-sm px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-outline-variant/30 bg-surface-container-lowest p-5 sm:p-6 shadow-2xl">
            {authMode === "profile" && authUser ? (
              <>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">Profil MedAI</p>
                    <h2 id="auth-title" className="mt-1 font-display text-xl font-bold text-on-surface">
                      {authUser.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Tutup profil"
                    onClick={() => setAuthModalOpen(false)}
                    className="w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container"
                  >
                    <span className="material-symbols-outlined text-[20px]">close</span>
                  </button>
                </div>
                <div className="mt-5 rounded-xl border border-outline-variant/30 bg-surface-container-low p-4">
                  <p className="text-xs text-on-surface-variant">Email akun</p>
                  <p className="mt-1 text-sm font-semibold text-on-surface break-all">{authUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-5 w-full rounded-xl border border-error/30 px-4 py-3 text-sm font-semibold text-error hover:bg-error-container/40"
                >
                  Keluar dari akun
                </button>
              </>
            ) : (
              <>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Rekam kesehatan pribadi
                    </p>
                    <h2 id="auth-title" className="mt-1 font-display text-xl font-bold text-on-surface">
                      {authMode === "register" ? "Buat akun MedAI" : "Masuk ke MedAI"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Tutup"
                    onClick={() => setAuthModalOpen(false)}
                    className="w-9 h-9 rounded-full text-on-surface-variant hover:bg-surface-container"
                  >
                    <span className="material-symbols-outlined text-[20px]">close</span>
                  </button>
                </div>
                <form onSubmit={handleAuthSubmit} className="mt-5 space-y-3">
                  {authMode === "register" && (
                    <label className="block">
                      <span className="text-xs font-semibold text-on-surface-variant">Nama lengkap</span>
                      <input
                        value={authName}
                        onChange={(event) => setAuthName(event.target.value)}
                        autoComplete="name"
                        required
                        className="mt-1.5 w-full rounded-xl border border-outline-variant/50 bg-surface px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    </label>
                  )}
                  <label className="block">
                    <span className="text-xs font-semibold text-on-surface-variant">Email</span>
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(event) => setAuthEmail(event.target.value)}
                      autoComplete="email"
                      required
                      className="mt-1.5 w-full rounded-xl border border-outline-variant/50 bg-surface px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-on-surface-variant">Kata sandi</span>
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(event) => setAuthPassword(event.target.value)}
                      autoComplete={authMode === "register" ? "new-password" : "current-password"}
                      minLength={8}
                      required
                      className="mt-1.5 w-full rounded-xl border border-outline-variant/50 bg-surface px-3.5 py-3 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                  </label>
                  {authError && (
                    <p role="alert" className="rounded-lg bg-error-container/50 px-3 py-2 text-xs text-on-error-container">
                      {authError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={authChecking}
                    className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-on-primary hover:bg-primary-container disabled:opacity-60"
                  >
                    {authMode === "register" ? "Buat akun" : "Masuk"}
                  </button>
                </form>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((mode) => (mode === "register" ? "login" : "register"));
                    setAuthError("");
                  }}
                  className="mt-4 w-full text-xs font-semibold text-primary"
                >
                  {authMode === "register" ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 max-w-sm bg-inverse-surface text-inverse-on-surface px-4 py-3 rounded-xl shadow-xl border border-outline-variant/20 flex items-center gap-2.5 text-xs font-medium"
        >
          <span className="material-symbols-outlined text-primary-fixed text-[18px] shrink-0">
            check_circle
          </span>
          <span className="flex-1">{toastMessage}</span>
          <button
            type="button"
            aria-label="Tutup notifikasi"
            onClick={() => setToastMessage(null)}
            className="opacity-75 hover:opacity-100"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}
    </div>
  );
}
