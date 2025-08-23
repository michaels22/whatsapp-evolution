import fs from "fs";
import path from "path";

const SESSIONS_DIR = path.resolve("sessions");
if (!fs.existsSync(SESSIONS_DIR)) fs.mkdirSync(SESSIONS_DIR, { recursive: true });

/** Armazena em memória:
 * Map: sessionId -> { sock, qr, status, createdAt, phoneNumber, deviceName, lastActivity }
 */
const sessions = new Map();

export function getSessions() {
  return sessions;
}

export function ensureSessionFolder(sessionId) {
  const p = path.join(SESSIONS_DIR, sessionId);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
  return p;
}

export function setSession(sessionId, data) {
  const prev = sessions.get(sessionId) || {};
  sessions.set(sessionId, { ...prev, ...data });
}

export function removeSession(sessionId) {
  sessions.delete(sessionId);
}

export function getSession(sessionId) {
  return sessions.get(sessionId);
}

export function listSessionsSummary() {
  return Array.from(sessions.entries()).map(([id, s]) => ({
    sessionId: id,
    status: s.status || "created",
    createdAt: s.createdAt,
    phoneNumber: s.phoneNumber,
    deviceName: s.deviceName,
    lastActivity: s.lastActivity,
  }));
}
