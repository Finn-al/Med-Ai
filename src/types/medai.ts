export type MainPage = "prototipe" | "project";

export type AppTab =
  | "ai-workspace"
  | "health-brief"
  | "ai-consultation"
  | "skrining"
  | "jadwal"
  | "lab-detail";

export type UploadFlowStep = "closed" | "upload-modal" | "preview" | "scanning";

export type BiomarkerStatus = "normal" | "watch" | "abnormal";

export interface BiomarkerItem {
  id: string;
  name: string;
  subtitle: string;
  value: string;
  unit: string;
  referenceRange: string;
  status: BiomarkerStatus;
  statusLabel: string;
  indicatorPercent: number;
  zoneLabels?: [string, string, string];
  indication?: string;
}

export interface PrescriptionItem {
  name: string;
  dosage: string;
  category: string;
}

export interface LabRecommendation {
  title: string;
  description: string;
  icon: string;
}

export interface LabReport {
  id: string;
  testCode: string;
  fileName: string;
  fileSize: string;
  title: string;
  panelName: string;
  clinicName: string;
  testDate: string;
  accuracy: string;
  overallStatus: BiomarkerStatus;
  statusHeadline: string;
  summaryTitle: string;
  summaryText: string;
  triagePriority?: string;
  triageTimeframe?: string;
  insightBadge: string;
  biomarkers: BiomarkerItem[];
  prescriptions?: PrescriptionItem[];
  drugInteractionWarning?: string;
  recommendations: LabRecommendation[];
}

export interface TriagePreview {
  title: string;
  urgency: string;
  rationale: string;
  steps: string[];
}

export interface ScreeningResult {
  differentialDiagnosis: string;
  probabilityPercent?: number;
  riskLevel: string;
  summaryNote: string;
  recommendations: { icon: string; text: string }[];
  timestamp?: string;
}

export type AgendaCategory = "doctor" | "screening" | "routine";

export interface AgendaItem {
  id: string;
  category: AgendaCategory;
  categoryLabel: string;
  dateNumber: number; // day in December 2026
  dateTimeLabel: string;
  title: string;
  subtitle: string;
  doctorName?: string;
  doctorInitials?: string;
  statusBadge: string;
  actionLabel: string;
  actionType: "ticket" | "screening" | "lab" | "instructions";
  linkedLabId?: string;
  isUrgent?: boolean;
}

export interface HabitItem {
  id: string;
  name: string;
  scheduleLabel: string;
  badgeText?: string;
  isResepOcr?: boolean;
  completed: boolean;
}

export interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  senderName: string;
  time: string;
  text: string;
  attachment?: {
    fileName: string;
    fileSize: string;
    labId?: string;
  };
  diagnosticCard?: {
    badge: string;
    title: string;
    probability: number;
    icdNote: string;
    clinicalNote: string;
    urgencyTitle: string;
    urgencyLevel: string;
    steps: string[];
    specialist?: {
      name: string;
      role: string;
      rating: string;
      status: string;
      avatarUrl: string;
    };
  };
  labHighlightCard?: {
    title: string;
    body: string;
    subMeta: string;
  };
  triageChecklist?: boolean;
  labOcrCard?: {
    accuracy: string;
    title: string;
    subtitle: string;
    biomarkers: { name: string; value: string; ref: string }[];
    prescriptions: PrescriptionItem[];
    warningTitle: string;
    warningText: string;
    integratedRecommendation: string;
  };
  actionGuidelines?: {
    urgencyTitle: string;
    urgencyDesc: string;
    steps: { title: string; desc: string }[];
    specialistName: string;
    specialistSubtitle: string;
  };
  urgencyNote?: string;
  actionSteps?: string[];
}

export interface BriefQuestion {
  id: string;
  question: string;
  reason: string;
  priority: "Tinggi" | "Sedang";
  checked: boolean;
}

export interface PersonalHealthBriefState {
  mainComplaint: string;
  timeline: string;
  accompanyingSymptoms: string[];
  triggers: string[];
  actionsTakenNotes: string;
  questions: BriefQuestion[];
  doctorNotes: string;
  consultationMode: boolean;
  lastUpdated: string;
}

