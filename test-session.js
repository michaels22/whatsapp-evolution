import makeWASocket, { useMultiFileAuthState } from "@whiskeysockets/baileys";
import qrcode from "qrcode-terminal"

async function connectToWhatsApp() {
  const { state, saveCreds } = await useMultiFileAuthState("sessions/teste")

  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: true,
  })

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update
    if (qr) {
      qrcode.generate(qr, { small: true })
    }
    if (connection === "close") {
      const shouldReconnect =
        (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut
      console.log("❌ Conexão fechada. Reconectar?", shouldReconnect)
      if (shouldReconnect) {
        connectToWhatsApp()
      }
    } else if (connection === "open") {
      console.log("✅ Conectado com sucesso!")
    }
  })

  sock.ev.on("creds.update", saveCreds)
}

connectToWhatsApp()
