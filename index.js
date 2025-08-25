import express from "express"
import { makeWASocket, useMultiFileAuthState } from "@whiskeysockets/baileys"
import qrcode from "qrcode-terminal"

const app = express()
app.use(express.json())

let sock

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState("sessions")

    sock = makeWASocket({
        auth: state
    })

    sock.ev.on("creds.update", saveCreds)

    sock.ev.on("connection.update", (update) => {
        const { connection, qr } = update

        if (qr) {
            console.log("📲 Escaneie o QR Code abaixo para conectar no WhatsApp:")
            qrcode.generate(qr, { small: true }) // <<< isso mostra a imagem no terminal
        }

        if (connection === "open") {
            console.log("✅ WhatsApp conectado com sucesso!")
        }
    })
}

connectToWhatsApp()

// 📌 Endpoint para enviar mensagens
app.post("/send", async (req, res) => {
    const { number, message } = req.body

    try {
        await sock.sendMessage(number + "@s.whatsapp.net", { text: message })
        res.json({ status: "Mensagem enviada com sucesso!" })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

app.listen(3000, () => {
    console.log("🚀 API rodando em http://localhost:3000")
})
