import React, { useState } from "react";

import type { AgendaItem, HabitItem, LabReport } from "../types/medai";

interface ScheduleViewProps {
  agendas: AgendaItem[];
  habits: HabitItem[];
  labReports: LabReport[];
  onToggleHabit: (id: string) => void;
  onStartScreening: () => void;
  onOpenLabDetail: (labId: string) => void;
  onAddAgenda: (agenda: Omit<AgendaItem, "id">) => void;
  onNotify: (msg: string) => void;
}

const FILTER_OPTIONS = [
  { id: "all", label: "Semua Jadwal", icon: "calendar_today" },
  { id: "doctor", label: "Kontrol & Lab", icon: "stethoscope" },
  { id: "screening", label: "Skrining Mandiri", icon: "assignment_turned_in" },
  { id: "routine", label: "Pengingat Harian", icon: "medication" },
] as const;

const MONTHS = [
  { name: "November 2026", days: 30, offset: 6, prevDays: 31 },
  { name: "Desember 2026", days: 31, offset: 1, prevDays: 30 },
  { name: "Januari 2027", days: 31, offset: 4, prevDays: 31 },
];

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  agendas,
  habits,
  labReports,
  onToggleHabit,
  onStartScreening,
  onOpenLabDetail,
  onAddAgenda,
  onNotify,
}) => {
  const [filter, setFilter] = useState<"all" | "doctor" | "screening" | "routine">("all");
  const [monthIndex, setMonthIndex] = useState(1); // Desember 2026
  const [selectedDate, setSelectedDate] = useState<number | null>(12);
  const [activeInfoModal, setActiveInfoModal] = useState<AgendaItem | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showNewAgendaForm, setShowNewAgendaForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newLocation, setNewLocation] = useState("");

  const currentMonth = MONTHS[monthIndex];
  const completedCount = habits.filter((h) => h.completed).length;
  const habitPct = habits.length > 0 ? Math.round((completedCount / habits.length) * 100) : 0;

  const filteredAgendas = agendas.filter((item) => {
    const matchesCategory = filter === "all" || item.category === filter;
    const matchesDate = selectedDate === null || monthIndex !== 1 || item.dateNumber === selectedDate || filter !== "all";
    return matchesCategory && (selectedDate === null ? true : matchesDate || agendas.every((a) => a.dateNumber !== selectedDate));
  });

  const dateHasDots = (day: number) => {
    if (monthIndex !== 1) return [];
    const dots: string[] = [];
    if (day === 12) dots.push("bg-primary", "bg-secondary");
    if (day === 13) dots.push("bg-secondary");
    if (day === 18) dots.push("bg-tertiary");
    if (agendas.some((a) => a.dateNumber === day && ![12, 13, 18].includes(day))) {
      dots.push("bg-primary");
    }
    return dots;
  };

  const latestNormalLab = labReports.find((r) => r.overallStatus === "normal") ?? labReports[0];

  const handleCreateAgenda = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const day = selectedDate ?? 12;
    onAddAgenda({
      category: "doctor",
      categoryLabel: "Kontrol dokter",
      dateNumber: day,
      dateTimeLabel: `${day} Des 2026, 14:00 WIB`,
      title: newTitle.trim(),
      subtitle: newLocation.trim() || "Telekonsultasi MedAI · Online",
      statusBadge: "Terjadwal",
      actionLabel: "Lihat Tiket & Rekomendasi",
      actionType: "ticket",
    });
    setNewTitle("");
    setNewLocation("");
    setShowNewAgendaForm(false);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Page Title & Notification Bell */}
      <div className="flex items-start justify-between gap-4 relative">
        <div>
          <p className="text-xs font-semibold text-primary">Profil Pengguna</p>
          <h1 className="font-display text-2xl sm:text-[2rem] font-bold text-on-surface tracking-tight mt-0.5">
            Jadwal &amp; Kalender Kesehatan
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Kelola konsultasi, skrining mandiri, dan rutinitas pengobatan harian.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewAgendaForm((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span>Tambah Jadwal</span>
          </button>

          <button
            type="button"
            aria-label="Notifikasi Jadwal"
            onClick={async () => {
              setShowNotifications((value) => !value);
              if ("Notification" in window) {
                const permission =
                  Notification.permission === "default"
                    ? await Notification.requestPermission()
                    : Notification.permission;
                if (permission === "granted") {
                  new Notification("MedAI", {
                    body: "Pengingat kesehatan aktif. Jadwal terdekat akan ditampilkan di sini.",
                    icon: "/src/assets/images/medai_logo_1795686933723.jpg",
                  });
                }
              }
            }}
            className="w-10 h-10 rounded-full bg-surface-container-lowest border border-outline-variant/25 flex items-center justify-center text-on-surface-variant hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">notifications_active</span>
          </button>
        </div>

        {showNotifications && (
          <div className="absolute right-0 top-14 z-30 w-80 bg-surface-container-lowest border border-outline-variant/30 rounded-xl shadow-lg p-4 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-on-surface">Pengingat Terdekat</span>
              <button
                type="button"
                onClick={() => setShowNotifications(false)}
                className="text-xs text-primary hover:underline"
              >
                Tutup
              </button>
            </div>
            <div className="text-xs text-on-surface-variant bg-surface-container-low p-2.5 rounded-lg">
              <strong className="text-on-surface block">Magnesium Glycinate · 21:00 WIB</strong>
              30 menit sebelum tidur untuk kualitas tidur nyenyak.
            </div>
            <div className="text-xs text-on-surface-variant bg-surface-container-low p-2.5 rounded-lg">
              <strong className="text-on-surface block">Puasa Lab · 17 Des 2026, 22:00 WIB</strong>
              Mulai puasa 10 jam sebelum pemeriksaan profil lipid.
            </div>
          </div>
        )}
      </div>

      {/* Add Agenda Quick Form */}
      {showNewAgendaForm && (
        <form
          onSubmit={handleCreateAgenda}
          className="bg-surface-container-lowest p-4 rounded-xl border border-primary/30 shadow-xs flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <label className="flex-1 flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant">
              Judul Konsultasi / Pemeriksaan
            </span>
            <input
              type="text"
              required
              placeholder="Contoh: Kontrol Dokter Saraf"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="px-3 py-2 rounded-lg bg-surface-container-low text-sm text-on-surface border border-outline-variant/25 focus:outline-none focus:border-primary"
            />
          </label>
          <label className="flex-1 flex flex-col gap-1">
            <span className="text-xs font-semibold text-on-surface-variant">Lokasi / Klinik</span>
            <input
              type="text"
              placeholder="RS Medika Sehat / Telekonsultasi"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              className="px-3 py-2 rounded-lg bg-surface-container-low text-sm text-on-surface border border-outline-variant/25 focus:outline-none focus:border-primary"
            />
          </label>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold whitespace-nowrap"
          >
            Simpan ({selectedDate ?? 12} Des)
          </button>
        </form>
      )}

      {/* Horizontal Filter Buttons */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`shrink-0 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 ${
                active
                  ? "bg-primary text-on-primary shadow-xs"
                  : "bg-surface-container-lowest border border-outline-variant/25 text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{opt.icon}</span>
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop 12-Col Layout: Calendar + Habit Tracker (Left 5) | Agenda Cards (Right 7) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Calendar & Daily Habit Tracker */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Interactive Monthly Calendar */}
          <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 shadow-xs p-4 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold text-on-surface">
                  {currentMonth.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMonthIndex(1);
                    setSelectedDate(12);
                    onNotify("Kembali ke tanggal hari ini (12 Des 2026)");
                  }}
                  className="px-2.5 py-1 rounded-md bg-surface-container text-primary text-xs font-semibold whitespace-nowrap"
                >
                  Hari Ini
                </button>
                {selectedDate !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="text-xs text-on-surface-variant hover:text-primary underline"
                  >
                    Semua Tgl
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Bulan sebelumnya"
                  disabled={monthIndex === 0}
                  onClick={() => setMonthIndex((i) => Math.max(0, i - 1))}
                  className="w-9 h-9 rounded-lg bg-surface-container-low hover:bg-surface-container disabled:opacity-40 text-on-surface-variant flex items-center justify-center transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                </button>
                <button
                  type="button"
                  aria-label="Bulan selanjutnya"
                  disabled={monthIndex === MONTHS.length - 1}
                  onClick={() => setMonthIndex((i) => Math.min(MONTHS.length - 1, i + 1))}
                  className="w-9 h-9 rounded-lg bg-surface-container-low hover:bg-surface-container disabled:opacity-40 text-on-surface-variant flex items-center justify-center transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-on-surface-variant">
              {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d, idx) => (
                <span key={d} className={`py-1 ${idx === 6 ? "text-secondary" : ""}`}>
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium tabular-nums">
              {Array.from({ length: currentMonth.offset }).map((_, i) => (
                <div key={`prev-${i}`} className="py-2 text-outline-variant opacity-50">
                  {currentMonth.prevDays - currentMonth.offset + i + 1}
                </div>
              ))}

              {Array.from({ length: currentMonth.days }).map((_, i) => {
                const day = i + 1;
                const isSelected = monthIndex === 1 && selectedDate === day;
                const dots = dateHasDots(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? null : day)}
                    className={`py-1.5 min-h-[38px] flex flex-col items-center justify-center rounded-lg transition-colors ${
                      isSelected
                        ? "bg-primary text-on-primary font-bold shadow-xs"
                        : "text-on-surface hover:bg-surface-container-low"
                    }`}
                  >
                    <span>{day}</span>
                    {dots.length > 0 && (
                      <div className="flex items-center gap-0.5 mt-0.5">
                        {dots.map((cls, di) => (
                          <span
                            key={di}
                            className={`w-1.5 h-1.5 rounded-full ${
                              isSelected ? "bg-primary-fixed" : cls
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Calendar Legend */}
            <div className="flex items-center justify-between bg-surface-container-low px-3 py-2 rounded-lg text-[11px] text-on-surface-variant">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary" />
                <span>Konsultasi</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-tertiary" />
                <span>Pemeriksaan lab</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                <span>Skrining &amp; rutin</span>
              </div>
            </div>
          </section>

          {/* Daily Habit Tracker Widget */}
          {(filter === "all" || filter === "routine") && (
            <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 shadow-xs p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                    <span className="material-symbols-outlined text-[20px]">medication</span>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-sm font-bold text-on-surface truncate">
                      Jadwal Minum Obat &amp; Suplemen Hari Ini
                    </h3>
                    <span className="text-xs text-on-surface-variant tabular-nums">
                      {completedCount} dari {habits.length} selesai diminum
                    </span>
                  </div>
                </div>
                <span className="text-xs font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-md tabular-nums shrink-0">
                  {habitPct}%
                </span>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                {habits.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-3 p-3 rounded-xl transition-colors ${
                      item.completed ? "bg-surface-container-low" : "bg-surface-container/60"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        aria-label={`Toggle ${item.name}`}
                        onClick={() => onToggleHabit(item.id)}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-all active:scale-90 shrink-0 ${
                          item.completed
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container-lowest border border-outline-variant text-transparent hover:text-primary"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">check</span>
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-sm font-semibold ${
                              item.completed
                                ? "line-through text-on-surface-variant"
                                : "text-on-surface"
                            }`}
                          >
                            {item.name}
                          </span>
                          {item.isResepOcr && (
                            <span className="px-1.5 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed text-[10px] font-semibold">
                              Resep Terbaca Otomatis
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-on-surface-variant mt-0.5">
                          <span className="material-symbols-outlined text-[14px] text-primary">
                            {item.completed ? "done_all" : "schedule"}
                          </span>
                          <span className="truncate">{item.scheduleLabel}</span>
                        </div>
                      </div>
                    </div>

                    {item.completed ? (
                      <span className="material-symbols-outlined text-primary text-[20px] shrink-0">
                        check_circle
                      </span>
                    ) : (
                      item.badgeText && (
                        <span className="text-[11px] font-semibold text-tertiary shrink-0">
                          {item.badgeText}
                        </span>
                      )
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Column: Upcoming Agendas & Verified Lab Summary */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">event_note</span>
              <h2 className="font-display text-lg font-bold text-on-surface">
                Agenda &amp; Jadwal Medis
              </h2>
            </div>
            <span className="text-xs text-on-surface-variant font-medium tabular-nums">
              {filteredAgendas.length} Terjadwal
              {selectedDate ? ` · ${selectedDate} Des` : ""}
            </span>
          </div>

          {filteredAgendas.map((card) => (
            <div
              key={card.id}
              className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 shadow-xs p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary">
                  {card.categoryLabel}
                </span>
                <div className="flex items-center gap-1 text-on-surface-variant text-xs font-medium tabular-nums">
                  <span className="material-symbols-outlined text-[15px] text-primary">
                    schedule
                  </span>
                  <span>{card.dateTimeLabel}</span>
                </div>
              </div>

              <div>
                <h3 className="font-display text-base font-bold text-on-surface">{card.title}</h3>
                {card.doctorName ? (
                  <div className="flex items-center gap-2.5 mt-2">
                    <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-primary font-bold text-xs shrink-0">
                      {card.doctorInitials}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-on-surface">
                        {card.doctorName}
                      </span>
                      <span className="text-xs text-on-surface-variant">{card.subtitle}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-on-surface-variant mt-1 leading-relaxed">
                    {card.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                  <span className="material-symbols-outlined text-[15px]">
                    {card.actionType === "instructions" ? "error_outline" : "check_circle"}
                  </span>
                  <span>{card.statusBadge}</span>
                </span>

                <button
                  type="button"
                  onClick={() => {
                    if (card.actionType === "screening") {
                      onStartScreening();
                    } else if (card.actionType === "lab" && card.linkedLabId) {
                      onOpenLabDetail(card.linkedLabId);
                    } else {
                      setActiveInfoModal(card);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap"
                >
                  <span>{card.actionLabel}</span>
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
              </div>
            </div>
          ))}

          {/* Verified Lab Card in Schedule */}
          {(filter === "all" || filter === "doctor") && latestNormalLab && (
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/25 shadow-xs p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-tertiary-fixed flex items-center justify-center text-tertiary shrink-0">
                    <span className="material-symbols-outlined text-[20px]">verified</span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-bold text-on-surface truncate">
                        Hasil Lab Tersimpan
                      </h3>
                      <span className="text-xs font-semibold text-primary shrink-0">
                        {latestNormalLab.accuracy}
                      </span>
                    </div>
                    <span className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5 truncate">
                      <span className="material-symbols-outlined text-[14px] text-primary">
                        description
                      </span>
                      <span>
                        {latestNormalLab.fileName} · {latestNormalLab.testDate}
                      </span>
                    </span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-primary shrink-0">Normal</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {latestNormalLab.biomarkers.slice(0, 2).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-lg bg-surface-container-low flex flex-col justify-between"
                  >
                    <span className="text-xs text-on-surface-variant">{b.name}</span>
                    <div className="mt-1 flex items-baseline gap-1 tabular-nums">
                      <span className="font-display text-lg font-bold text-on-surface">
                        {b.value}
                      </span>
                      <span className="text-xs text-on-surface-variant">{b.unit}</span>
                    </div>
                    <span className="text-[11px] text-primary font-medium mt-0.5">
                      Normal ({b.referenceRange})
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5 text-on-surface-variant text-xs truncate">
                  <span className="material-symbols-outlined text-[16px] text-tertiary">
                    clinical_notes
                  </span>
                  <span className="truncate">Resep Terlampir: Paracetamol 500mg</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenLabDetail(latestNormalLab.id)}
                  className="px-3 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-xs font-semibold transition-colors flex items-center gap-1 shrink-0 whitespace-nowrap"
                >
                  <span>Lihat Detail Lab &amp; Resep</span>
                  <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Ticket / Lab Instructions Detail Modal */}
      {activeInfoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveInfoModal(null)}
        >
          <div
            className="bg-surface-container-lowest rounded-2xl max-w-md w-full p-5 shadow-xl border border-outline-variant/30 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-semibold text-primary">
                  {activeInfoModal.categoryLabel}
                </span>
                <h3 className="font-display text-lg font-bold text-on-surface mt-0.5">
                  {activeInfoModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveInfoModal(null)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="bg-surface-container-low p-3.5 rounded-xl text-xs flex flex-col gap-2 text-on-surface-variant">
              <div className="flex justify-between">
                <span>Waktu Terjadwal</span>
                <strong className="text-on-surface tabular-nums">
                  {activeInfoModal.dateTimeLabel}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Lokasi / Fasilitas</span>
                <strong className="text-on-surface text-right">{activeInfoModal.subtitle}</strong>
              </div>
              <div className="flex justify-between">
                <span>Kode Antrean</span>
                <strong className="text-primary font-mono">MED-2026-884</strong>
              </div>
            </div>

            <div className="text-xs text-on-surface-variant leading-relaxed">
              {activeInfoModal.actionType === "instructions" ? (
                <ul className="list-disc pl-4 space-y-1">
                  <li>Puasa makan &amp; minuman berkalori selama 10–12 jam sebelum pengambilan darah.</li>
                  <li>Tetap diperbolehkan minum air putih secukupnya agar terhidrasi.</li>
                  <li>Bawa KTP / kartu asuransi saat registrasi di loket lab.</li>
                </ul>
              ) : (
                <p>
                  Tunjukkan kode antrean <strong className="text-on-surface">MED-2026-884</strong> di
                  meja resepsionis atau masuk ruang telekonsultasi 10 menit sebelum jadwal. Ringkasan
                  skrining dan hasil lab Anda sudah tersinkronisasi.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveInfoModal(null);
                onNotify("Pengingat jadwal disinkronkan.");
              }}
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary text-xs font-semibold"
            >
              Mengerti &amp; Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
