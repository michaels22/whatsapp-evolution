import { makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } from "@whiskeysockets/baileys"
import qrcode from "qrcode";
import { v4 as uuidv4 } from "uuid";
import { ensureSessionFolder, setSession, getSession, removeSession } from "./sessions.js";
import { emitWebhook } from "./webhook.js";

export async function createInstance(customId) {
  const sessionId = customId || uuidv4()
  ensureSessionFolder(sessionId)

  const { state, saveCreds } = await useMultiFileAuthState(`sessions/${sessionId}`)
  const { version } = await fetchLatestBaileysVersion()

  const sock = makeWASocket({
    version,
    auth: state,
    printQRInTerminal: false,
    markOnlineOnConnect: true,
    syncFullHistory: false
  })

  setSession(sessionId, {
    sock,
    qr: null,
    status: "connecting",
    createdAt: new Date().toISOString()
  })

  sock.ev.on("creds.update", saveCreds)

  sock.ev.on("connection.update", async (update) => {
    if (update.qr) {
      const qrImage = await qrcode.toDataURL(update.qr)
      setSession(sessionId, { qr: qrImage, status: "connecting" })
      await emitWebhook("qr", { sessionId, qr: qrImage })
    }

    if (update.connection === "open") {
      setSession(sessionId, {
        qr: null,
        status: "open",
        lastActivity: new Date().toISOString()
      })
      await emitWebhook("connected", { sessionId })
      console.log(`✅ sessão ${sessionId} conectada`)
    }

    if (update.connection === "close") {
      setSession(sessionId, {
        status: "disconnected",
        lastActivity: new Date().toISOString()
      })
      await emitWebhook("disconnected", { sessionId })
      console.log(`🔌 sessão ${sessionId} desconectada`)
    }
  })

  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (!messages?.length) return
    const m = messages[0]
    const remoteJid = m.key.remoteJid
    const text =
      m.message?.conversation ||
      m.message?.extendedTextMessage?.text ||
      m.message?.imageMessage?.caption ||
      m.message?.videoMessage?.caption ||
      ""

    setSession(sessionId, { lastActivity: new Date().toISOString() })
    await emitWebhook("message", {
      sessionId,
      type,
      from: remoteJid,
      text,
      raw: m
    })
  })

  return sessionId
}

export function getQr(sessionId) {
  const s = getSession(sessionId)
  return s?.qr || null
}

export function getStatus(sessionId) {
  const s = getSession(sessionId)
  if (!s) return null
  return {
    sessionId,
    status: s.status || "created",
    createdAt: s.createdAt,
    phoneNumber: s.phoneNumber,
    deviceName: s.deviceName,
    lastActivity: s.lastActivity
  }
}

export async function sendText(sessionId, number, message) {
  const s = getSession(sessionId)
  if (!s?.sock) throw new Error("Sessão não conectada")
  const jid = normalizeNumber(number)
  await s.sock.sendMessage(jid, { text: message })
  setSession(sessionId, { lastActivity: new Date().toISOString() })
  return { success: true }
}

export async function sendMedia(sessionId, number, buffer, mimetype, filename, caption = "") {
  const s = getSession(sessionId)
  if (!s?.sock) throw new Error("Sessão não conectada")
  const jid = normalizeNumber(number)

  const msg =
    mimetype?.startsWith("image/")
      ? { image: buffer, mimetype, caption }
      : mimetype?.startsWith("video/")
      ? { video: buffer, mimetype, caption }
      : mimetype?.startsWith("audio/")
      ? { audio: buffer, mimetype, ptt: false }
      : { document: buffer, mimetype, fileName: filename || "file" }

  await s.sock.sendMessage(jid, msg)
  setSession(sessionId, { lastActivity: new Date().toISOString() })
  return { success: true }
}

export async function deleteInstance(sessionId) {
  const s = getSession(sessionId)
  try {
    await s?.sock?.logout?.()
  } catch {}
  removeSession(sessionId)
  return { success: true }
}

function normalizeNumber(n) {
  const digits = String(n).replace(/\D/g, "")
  return digits + "@s.whatsapp.net"
}
