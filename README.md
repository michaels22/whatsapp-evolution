# WhatsApp Evolution (Baileys)

## Rodando localmente
cp .env.example .env  # se tiver um template
npm install
npm run start

# ou com docker
docker build -t whatsapp-evolution .
docker run -p 3000:3000 --env-file .env -v $(pwd)/sessions:/app/sessions whatsapp-evolution

## Fluxo
1) Criar sessão
POST /instances
{ "instanceId": "minha-sessao" }  # opcional

→ { "success": true, "sessionId": "..." }

2) Obter QR
GET /instances/:id/qr
→ { "success": true, "qr": "data:image/png;base64,..." }

3) Ver status
GET /instances/:id/status
→ { "success": true, "session": { status: "open", ... } }

4) Enviar texto
POST /messages
{ "sessionId": "...", "to": "55DDDNNNNNNN", "message": "Olá!" }

5) Enviar mídia (multipart/form-data)
POST /messages/media
fields:
- sessionId
- to
- caption (opcional)
- file (binary)

6) Enviar em massa
POST /messages/bulk
{
  "sessionId": "...",
  "items": [
    { "to": "55DDDNNNNNNN", "message": "msg 1" },
    { "to": "55DDDNNNNNNN", "message": "msg 2" }
  ]
}

7) Deletar sessão
DELETE /instances/:id

## Webhook (opcional)
Defina WEBHOOK_URL no .env para receber:
- { event: "qr", payload: { sessionId, qr } }
- { event: "connected", payload: { sessionId } }
- { event: "disconnected", payload: { sessionId } }
- { event: "message", payload: { sessionId, type, from, text, raw } }