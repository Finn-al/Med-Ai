import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import os from "os";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import type { Request, Response, NextFunction } from "express";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envFiles = [".env.local", ".env"]
  .map((f) => path.resolve(__dirname, f))
  .filter((p) => fs.existsSync(p));
if (envFiles.length > 0) {
  dotenv.config({ path: envFiles, quiet: true });
}

function resolvePort(): number {
  const portFlagIndex = process.argv.indexOf("--port");
  if (portFlagIndex !== -1 && process.argv[portFlagIndex + 1]) {
    const cliPort = Number(process.argv[portFlagIndex + 1]);
    if (Number.isFinite(cliPort) && cliPort > 0) return cliPort;
  }
  const envPort = Number(process.env.PORT);
  return Number.isFinite(envPort) && envPort > 0 ? envPort : 3000;
}

const PORT = resolvePort();
const MODEL_ID = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

const DATA_DIR = process.env.VERCEL === "1"
  ? path.join(os.tmpdir(), "medai")
  : path.resolve(__dirname, "data");
const DB_PATH = path.resolve(DATA_DIR, "medai.sqlite");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS health_records (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    record_type TEXT NOT NULL,
    encrypted_payload TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(user_id, record_type),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    details TEXT,
    ip_address TEXT,
    created_at TEXT NOT NULL
  );
`);

class MissingApiKeyError extends Error {
  constructor() {
    super(
      "GEMINI_API_KEY belum dikonfigurasi. Silakan isi GEMINI_API_KEY pada file .env / .env.local di root project (atau panel Settings > Secrets)."
    );
    this.name = "MissingApiKeyError";
  }
}

function getAIClient() {
  const rawKey = process.env.GEMINI_API_KEY || process.env.API_KEY || "";
  const apiKey = rawKey.trim().replace(/^["']|["']$/g, "");
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new MissingApiKeyError();
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseAiJson<T>(rawText: string | undefined, fallback: T): T {
  const cleaned = (rawText ?? "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

const COOKIE_NAME = "medai_session";
const COOKIE_SECRET_PATH = path.resolve(DATA_DIR, "medai.key");

function getDataKey(): Buffer {
  const configured = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (configured) return crypto.createHash("sha256").update(configured).digest();
  if (fs.existsSync(COOKIE_SECRET_PATH)) {
    return Buffer.from(fs.readFileSync(COOKIE_SECRET_PATH, "utf8").trim(), "hex");
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(COOKIE_SECRET_PATH, key.toString("hex"), { mode: 0o600 });
  return key;
}

const DATA_KEY = getDataKey();

function encryptPayload(payload: unknown): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", DATA_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString("base64"), tag.toString("base64"), encrypted.toString("base64")].join(".");
}

function decryptPayload(payload: string): unknown {
  const [ivText, tagText, encryptedText] = payload.split(".");
  if (!ivText || !tagText || !encryptedText) throw new Error("Invalid encrypted health record.");
  const decipher = crypto.createDecipheriv("aes-256-gcm", DATA_KEY, Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedText, "base64")),
    decipher.final(),
  ]);
  return JSON.parse(decrypted.toString("utf8"));
}

function parseCookies(req: Request): Record<string, string> {
  const result: Record<string, string> = {};
  for (const pair of String(req.headers.cookie || "").split(";")) {
    const index = pair.indexOf("=");
    if (index > 0) {
      result[pair.slice(0, index).trim()] = decodeURIComponent(pair.slice(index + 1).trim());
    }
  }
  return result;
}

function setSessionCookie(res: Response, sessionId: string, expiresAt: Date) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Strict; Path=/; Expires=${expiresAt.toUTCString()}`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`
  );
}

function getSession(req: Request) {
  const sessionId = parseCookies(req)[COOKIE_NAME];
  if (!sessionId) return null;
  return db
    .prepare(
      `SELECT s.id, s.user_id, s.expires_at, u.name, u.email
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`
    )
    .get(sessionId, new Date().toISOString()) as
    | { id: string; user_id: string; expires_at: string; name: string; email: string }
    | undefined;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: "Silakan masuk terlebih dahulu." });
  (req as Request & { authUser: typeof session }).authUser = session;
  return next();
}

function audit(userId: string | null, action: string, details: unknown, req: Request) {
  db.prepare(
    "INSERT INTO audit_log (id, user_id, action, details, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(
    crypto.randomUUID(),
    userId,
    action,
    JSON.stringify(details).slice(0, 4000),
    String(req.ip || req.socket.remoteAddress || ""),
    new Date().toISOString()
  );
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(max: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= max) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
      return res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi beberapa saat." });
    }
    bucket.count += 1;
    return next();
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  let delayMs = 400;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      const isTransient = /429|503|RESOURCE_EXHAUSTED|UNAVAILABLE|ECONNRESET|ETIMEDOUT/i.test(msg);
      if (!isTransient || attempt >= maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, delayMs));
      delayMs *= 2;
      attempt += 1;
    }
  }
}

function getHttpErrorDetails(error: unknown, fallbackMessage: string) {
  if (error instanceof MissingApiKeyError) {
    return { status: 503, message: error.message };
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(message)) {
    return {
      status: 403,
      message:
        "Kunci API Gemini tidak valid atau tidak memiliki izin. Periksa GEMINI_API_KEY pada file .env / .env.local (atau Settings > Secrets).",
    };
  }
  if (/NOT_FOUND|not found for API version/i.test(message)) {
    return {
      status: 404,
      message: `Model Gemini "${MODEL_ID}" tidak tersedia untuk API key Anda. Anda dapat mengatur GEMINI_MODEL di .env (misalnya gemini-2.5-flash).`,
    };
  }
  return { status: 500, message };
}

export async function createApp() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  app.post("/api/auth/register", rateLimit(8, 10 * 60 * 1000), async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) {
        return res.status(400).json({ error: "Nama minimal 2 karakter, email valid, dan kata sandi minimal 8 karakter." });
      }
      const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existing) return res.status(409).json({ error: "Email sudah terdaftar." });

      const userId = crypto.randomUUID();
      const passwordHash = bcrypt.hashSync(password, 10);
      db.prepare(
        "INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)"
      ).run(userId, name, email, passwordHash, new Date().toISOString());

      const sessionId = crypto.randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      db.prepare(
        "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
      ).run(sessionId, userId, expiresAt.toISOString(), new Date().toISOString());
      setSessionCookie(res, sessionId, expiresAt);
      audit(userId, "auth.register", { email }, req);
      return res.status(201).json({ user: { id: userId, name, email } });
    } catch (error) {
      console.error("[/api/auth/register]", error);
      return res.status(500).json({ error: "Gagal membuat akun." });
    }
  });

  app.post("/api/auth/login", rateLimit(10, 10 * 60 * 1000), async (req, res) => {
    try {
      const email = String(req.body?.email || "").trim().toLowerCase();
      const password = String(req.body?.password || "");
      const user = db.prepare(
        "SELECT id, name, email, password_hash FROM users WHERE email = ?"
      ).get(email) as
        | { id: string; name: string; email: string; password_hash: string }
        | undefined;
      if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        audit(null, "auth.login_failed", { email }, req);
        return res.status(401).json({ error: "Email atau kata sandi salah." });
      }

      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
      const sessionId = crypto.randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      db.prepare(
        "INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)"
      ).run(sessionId, user.id, expiresAt.toISOString(), new Date().toISOString());
      setSessionCookie(res, sessionId, expiresAt);
      audit(user.id, "auth.login", { email }, req);
      return res.json({ user: { id: user.id, name: user.name, email: user.email } });
    } catch (error) {
      console.error("[/api/auth/login]", error);
      return res.status(500).json({ error: "Gagal masuk." });
    }
  });

  app.post("/api/auth/logout", requireAuth, (req, res) => {
    const session = getSession(req);
    if (session) {
      db.prepare("DELETE FROM sessions WHERE id = ?").run(session.id);
      audit(session.user_id, "auth.logout", {}, req);
    }
    clearSessionCookie(res);
    return res.json({ ok: true });
  });

  app.get("/api/auth/me", (req, res) => {
    const session = getSession(req);
    if (!session) return res.json({ user: null });
    return res.json({ user: { id: session.user_id, name: session.name, email: session.email } });
  });

  app.get("/api/health/state", requireAuth, (req, res) => {
    const session = (req as Request & { authUser: { user_id: string } }).authUser;
    const rows = db.prepare(
      "SELECT record_type, encrypted_payload, updated_at FROM health_records WHERE user_id = ?"
    ).all(session.user_id) as { record_type: string; encrypted_payload: string; updated_at: string }[];
    const state: Record<string, unknown> = {};
    for (const row of rows) {
      try {
        state[row.record_type] = decryptPayload(row.encrypted_payload);
      } catch {
        audit(session.user_id, "health.decrypt_failed", { recordType: row.record_type }, req);
      }
    }
    return res.json({ state });
  });

  app.put("/api/health/state", requireAuth, rateLimit(30, 60 * 1000), (req, res) => {
    const session = (req as Request & { authUser: { user_id: string } }).authUser;
    const state = req.body?.state;
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      return res.status(400).json({ error: "State rekam kesehatan tidak valid." });
    }
    const now = new Date().toISOString();
    const upsert = db.prepare(`
      INSERT INTO health_records (id, user_id, record_type, encrypted_payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, record_type) DO UPDATE SET encrypted_payload = excluded.encrypted_payload, updated_at = excluded.updated_at
    `);
    const transaction = db.transaction((entries: [string, unknown][] ) => {
      for (const [recordType, payload] of entries) {
        if (!["labReports", "agendas", "habits", "healthBrief", "liveMessages", "labMessages", "hydrationLiters", "medReminderTaken", "screeningResults"].includes(recordType)) continue;
        upsert.run(crypto.randomUUID(), session.user_id, recordType, encryptPayload(payload), now, now);
      }
    });
    transaction(Object.entries(state));
    audit(session.user_id, "health.state_updated", { recordTypes: Object.keys(state) }, req);
    return res.json({ ok: true });
  });

  app.get("/api/audit/me", requireAuth, (req, res) => {
    const session = (req as Request & { authUser: { user_id: string } }).authUser;
    const rows = db.prepare(
      "SELECT id, action, details, created_at FROM audit_log WHERE user_id = ? ORDER BY created_at DESC LIMIT 100"
    ).all(session.user_id);
    return res.json({ entries: rows });
  });

  // 1. Quick Triage Preview for Dashboard Prompt Chips
  app.post("/api/ai/triage-preview", rateLimit(20, 60 * 1000), async (req, res) => {
    try {
      const { symptom, specialty, age } = req.body as { symptom?: string; specialty?: string; age?: string };
      if (!symptom) {
        return res.status(400).json({ error: "Symptom query is required." });
      }
      const ai = getAIClient();
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_ID,
          contents: `Evaluate this patient symptom query for clinical triage preview in Bahasa Indonesia / concise clinical terms:
Symptom: "${symptom}"
Active Specialty Focus: "${specialty || "General"}"
${typeof age === "string" && age.trim() ? `Usia pengguna: ${age.trim()}.` : "Usia pengguna belum diberikan."}`,
          config: {
            systemInstruction:
              "You are MedAI Clinical Copilot. Provide concise, medically sound initial triage previews with clear rationale and 3 immediate protocol steps. Output JSON only.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: "Differential triage title, e.g. Tension Headache vs Sinusitis",
                },
                urgency: {
                  type: Type.STRING,
                  description: "One of: Low Urgency, Moderate Urgency, High Urgency",
                },
                rationale: {
                  type: Type.STRING,
                  description: "Concise 2-sentence clinical diagnostic rationale.",
                },
                steps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Exactly 3 numbered protocol steps.",
                },
              },
              required: ["title", "urgency", "rationale", "steps"],
            },
          },
        })
      );

      const parsed = parseAiJson(response.text, {});
      return res.json(parsed);
    } catch (error: unknown) {
      const { status, message } = getHttpErrorDetails(error, "Failed to generate triage preview.");
      if (!(error instanceof MissingApiKeyError)) {
        console.error("[/api/ai/triage-preview]", error);
      }
      return res.status(status).json({ error: message });
    }
  });

  // 2. Symptom Screening Form Analysis
  app.post("/api/ai/screening", rateLimit(12, 60 * 1000), async (req, res) => {
    try {
      const { category, age, duration, temperature, bloodPressure, heartRate, description, tags } = req.body;
      const ai = getAIClient();

      const prompt = `Lakukan skrining klinis awal untuk pasien berikut (jawab dalam Bahasa Indonesia):
- Kategori Keluhan: ${category}
- Usia: ${age}
- Durasi Keluhan: ${duration}
- Tanda Vital: Suhu ${temperature}°C, Tensi ${bloodPressure} mmHg, Detak Jantung ${heartRate} bpm
- Deskripsi Gejala: ${description}
- Gejala Tambahan: ${Array.isArray(tags) && tags.length > 0 ? tags.join(", ") : "Tidak ada tambahan"}`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_ID,
          contents: prompt,
          config: {
            systemInstruction:
              "Anda adalah MedAI Clinical Triage AI. Berikan analisis skrining awal berbasis bukti medis secara empatik, terstruktur, dan aman dalam Bahasa Indonesia. Jangan menyatakan probabilitas persentase karena data yang tersedia belum mengukur probabilitas tersebut. Berikan 3 langkah penanganan awal yang spesifik.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                differentialDiagnosis: { type: Type.STRING },
                probabilityPercent: { type: Type.INTEGER, description: "Optional. Omit or use null if no calibrated probability is available." },
                riskLevel: {
                  type: Type.STRING,
                  description: "e.g., Low Risk, Low - Moderate Risk, Moderate Risk, High Priority",
                },
                recommendations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      icon: {
                        type: Type.STRING,
                        description: "Material symbol name: water_drop, medication, or hourglass_top",
                      },
                      text: { type: Type.STRING },
                    },
                    required: ["icon", "text"],
                  },
                },
                summaryNote: { type: Type.STRING },
              },
              required: [
                "differentialDiagnosis",
                "riskLevel",
                "recommendations",
                "summaryNote",
              ],
            },
          },
        })
      );

      const parsed = parseAiJson(response.text, {});
      return res.json(parsed);
    } catch (error: unknown) {
      const { status, message } = getHttpErrorDetails(error, "Failed to analyze symptoms.");
      if (!(error instanceof MissingApiKeyError)) {
        console.error("[/api/ai/screening]", error);
      }
      return res.status(status).json({ error: message });
    }
  });

  // 3. Live AI Consultation Chat (General Clinical + Lab Follow-up)
  app.post("/api/ai/chat", rateLimit(30, 60 * 1000), async (req, res) => {
    try {
      const { messages, contextMode, activeLab, checkedSymptoms } = req.body;
      const latestMessage = Array.isArray(messages)
        ? String(messages[messages.length - 1]?.text || "")
        : "";
      const emergencyText = `${latestMessage} ${Array.isArray(checkedSymptoms) ? checkedSymptoms.join(" ") : ""}`.toLowerCase();
      const emergencyPatterns = [
        /(nyeri dada.{0,40}(sesak napas|keringat dingin|pingsan|menyebar ke rahang|menyebar ke lengan))/,
        /(sesak napas.{0,30}(berat|mendadak|tak bisa berbicara|diikuti b.\s*biru|perubahan kesadaran))/,
        /(kesadaran menurun|pingsan|kejang berulang|pendarahan berat|batuk darah|darah pada tinja|stroke|lemas separuh tubuh|bunuh diri|akan bunuh diri)/,
        /(darurat|igd sekarang)/,
      ];
      const negatedEmergency =
        /(tidak (terlalu )?(parah|darurat|gawat|berbahaya)|bukan (darurat|gawat|berbahaya)|tidak perlu igd)/.test(emergencyText);
      const emergencyMatch =
        !negatedEmergency && emergencyPatterns.some((pattern) => pattern.test(emergencyText));
      if (emergencyMatch) {
        const authUser = (req as Request & { authUser?: { user_id: string } }).authUser;
        if (authUser) {
          audit(authUser.user_id, "clinical.emergency_guard_triggered", {}, req);
        }
        return res.json({
          reply:
            "Gejala yang Anda sebutkan dapat menjadi tanda darurat. Jangan menunggu respons AI. Hubungi layanan darurat setempat atau pergi ke IGD sekarang; jika berisiko, mintalah orang lain mendampingi Anda.",
          urgencyNote: "DARURAT — segera hubungi layanan darurat atau IGD.",
          actionSteps: [
            "Hubungi layanan darurat setempat sekarang.",
            "Jangan menyetir sendiri dan hindari menunda pertolongan.",
            "Siapkan daftar obat, alergi, dan hasil pemeriksaan terbaru.",
          ],
          suggestedFollowUps: ["Menghubungi IGD", "Kontak orang terdekat", "Siapkan obat dan alergi"],
        });
      }
      const ai = getAIClient();

      const biomarkersList = Array.isArray(activeLab?.biomarkers)
        ? activeLab.biomarkers
            .map(
              (b: { name: string; value: string; unit: string; status: string }) =>
                `${b.name}: ${b.value} ${b.unit} [${b.status}]`
            )
            .join("; ")
        : "";
      const labSummary = activeLab
        ? `Rekam Lab Terhubung: ${activeLab.title} (${activeLab.clinicName}, ${activeLab.testDate}). Status: ${activeLab.overallStatus}.${
            biomarkersList ? ` Biomarker utama: ${biomarkersList}.` : ""
          }`
        : "Belum ada berkas lab spesifik yang dipilih.";

      const symptomContext =
        Array.isArray(checkedSymptoms) && checkedSymptoms.length > 0
          ? `Gejala triage yang dicentang pasien: ${checkedSymptoms.join(", ")}.`
          : "";

      const historyText = Array.isArray(messages)
        ? messages
            .slice(-10)
            .map((m: { sender: string; text: string }) => `${m.sender === "user" ? "Pasien" : "Dr. MedAI"}: ${m.text}`)
            .join("\n")
        : "";

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_ID,
          contents: `Riwayat percakapan terakhir:\n${historyText}\n\nBerikan respons klinis Dr. MedAI yang membantu, akurat, empatik, dan ringkas untuk pesan pasien terakhir.`,
          config: {
            systemInstruction: `Anda adalah Dr. MedAI, asisten dokter klinis AI di platform MedAI.
Mode Konsultasi: ${contextMode === "lab-followup" ? "Follow-up Hasil Lab Biomarker" : "Konsultasi Klinis Live AI"}.
Profil Pasien: gunakan hanya data yang diberikan pengguna. Jangan mengasumsikan nama, usia, jenis kelamin, atau riwayat yang tidak tersedia.
${labSummary}
${symptomContext}
Berikan jawaban dalam Bahasa Indonesia yang jelas, terstruktur, menenangkan namun tetap memperhatikan tanda bahaya medis (red flags) serta mengingatkan konsultasi dokter resmi bila diperlukan.`,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: { type: Type.STRING, description: "Main clinical response message in Indonesian." },
                urgencyNote: {
                  type: Type.STRING,
                  description: "Optional short urgency note if relevant, or empty string.",
                },
                actionSteps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "0 to 3 concise actionable follow-up tips.",
                },
                suggestedFollowUps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "3 short follow-up questions the patient might tap next.",
                },
              },
              required: ["reply", "actionSteps", "suggestedFollowUps"],
            },
          },
        })
      );

      const parsed = parseAiJson(response.text, {});
      return res.json(parsed);
    } catch (error: unknown) {
      const { status, message } = getHttpErrorDetails(error, "Failed to get AI consultation response.");
      if (!(error instanceof MissingApiKeyError)) {
        console.error("[/api/ai/chat]", error);
      }
      return res.status(status).json({ error: message });
    }
  });

  // 4. Multimodal Lab / Prescription AI OCR Analysis
  app.post("/api/ai/ocr-lab", rateLimit(8, 60 * 1000), async (req, res) => {
    try {
      const { fileBase64, mimeType, fileName, docCategory } = req.body as {
        fileBase64?: string;
        mimeType?: string;
        fileName?: string;
        docCategory?: string;
      };

      if (!fileBase64 || !mimeType) {
        return res.status(400).json({ error: "Document file data and MIME type are required." });
      }

      const ai = getAIClient();
      const parts = [
        {
          inlineData: {
            mimeType,
            data: fileBase64,
          },
        },
        {
          text: `Ekstrak seluruh data klinis dari dokumen medis ini (Kategori: ${docCategory || "Hasil Tes Lab / Darah"}, Nama File: ${fileName || "dokumen"}).
Identifikasi nama klinik/lab, tanggal tes, setiap biomarker beserta nilai, satuan, rentang rujukan, status ('normal', 'watch', atau 'abnormal'), posisi persentase indikator (0-100), dan indikasi klinis singkat.
Jika ada resep obat, ekstrak juga nama obat, dosis, dan kategorinya, serta peringatan interaksi obat bila ada. Berikan ringkasan klinis & 3 rekomendasi tindak lanjut dalam Bahasa Indonesia.`,
        },
      ];

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_ID,
          contents: { parts },
          config: {
            systemInstruction:
              "Anda adalah mesin AI OCR Medis & Telaah Klinis MedAI. Ekstrak nilai biomarker laboratorium dan resep obat secara akurat dari gambar atau PDF dokumen medis. Kembalikan JSON terstruktur.",
            responseMimeType: "application/json",
            responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              clinicName: { type: Type.STRING },
              testDate: { type: Type.STRING },
              accuracy: { type: Type.STRING },
              overallStatus: { type: Type.STRING, description: "normal | watch | abnormal" },
              summaryTitle: { type: Type.STRING },
              summaryText: { type: Type.STRING },
              triageTimeframe: { type: Type.STRING },
              biomarkers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    value: { type: Type.STRING },
                    unit: { type: Type.STRING },
                    referenceRange: { type: Type.STRING },
                    status: { type: Type.STRING, description: "normal | watch | abnormal" },
                    statusLabel: { type: Type.STRING },
                    indicatorPercent: { type: Type.INTEGER },
                    indication: { type: Type.STRING },
                  },
                  required: ["name", "subtitle", "value", "unit", "referenceRange", "status", "statusLabel", "indicatorPercent"],
                },
              },
              prescriptions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    dosage: { type: Type.STRING },
                    category: { type: Type.STRING },
                  },
                  required: ["name", "dosage", "category"],
                },
              },
              drugInteractionWarning: { type: Type.STRING },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    icon: { type: Type.STRING },
                  },
                  required: ["title", "description", "icon"],
                },
              },
            },
            required: ["title", "clinicName", "testDate", "accuracy", "overallStatus", "summaryTitle", "summaryText", "biomarkers", "recommendations"],
          },
        },
        })
      );

      const parsed = parseAiJson(response.text, {});
      return res.json(parsed);
    } catch (error: unknown) {
      const { status, message } = getHttpErrorDetails(error, "Failed to run AI OCR on lab document.");
      if (!(error instanceof MissingApiKeyError)) {
        console.error("[/api/ai/ocr-lab]", error);
      }
      return res.status(status).json({ error: message });
    }
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) return next();
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  return app;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  void createApp()
    .then((app) => {
      app.listen(PORT, "0.0.0.0", () => {
        console.log(`MedAI server running on http://localhost:${PORT}`);
      });
    })
    .catch((error: unknown) => {
      console.error("Failed to start MedAI server.", error);
      process.exitCode = 1;
    });
}
