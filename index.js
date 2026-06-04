
const {
default: makeWASocket,
useMultiFileAuthState,
DisconnectReason,
downloadMediaMessage
} = require("@whiskeysockets/baileys")

const P = require("pino")
const fs = require("fs")
const { Sticker } = require("wa-sticker-formatter")
const axios = require("axios")

const dbFile = "./database.json"

if (!fs.existsSync(dbFile)) {
fs.writeFileSync(dbFile, JSON.stringify({
users: {},
premium: []
}, null, 2))
}

const db = JSON.parse(fs.readFileSync(dbFile))

const owner = "6281234567890"

async function startBot() {

const { state, saveCreds } = await useMultiFileAuthState("./session")

const sock = makeWASocket({
logger: P({ level: "silent" }),
auth: state,
browser: ["Modern AI Bot", "Chrome", "1.0.0"],
markOnlineOnConnect: true
})

const pairingNumber = process.env.PAIRING_NUMBER || ""

if (!sock.authState.creds.registered && pairingNumber) {

setTimeout(async () => {

const code = await sock.requestPairingCode(pairingNumber)
console.log("PAIRING CODE:", code)

}, 3000)

}

sock.ev.on("creds.update", saveCreds)

sock.ev.on("connection.update", async (update) => {

const { connection, lastDisconnect } = update

if (connection === "close") {

const shouldReconnect =
lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut

if (shouldReconnect) {
startBot()
}

}

if (connection === "open") {
console.log("Bot online")
}

})

sock.ev.on("messages.upsert", async ({ messages }) => {

try {

const msg = messages[0]

if (!msg.message) return
if (msg.key.fromMe) return

await sock.readMessages([msg.key])

const from = msg.key.remoteJid
const sender = msg.key.participant || from

const text =
msg.message.conversation ||
msg.message.imageMessage?.caption ||
msg.message.extendedTextMessage?.text ||
""

const command = text.split(" ")[0].toLowerCase()
const args = text.split(" ").slice(1)
const query = args.join(" ")

if (!db.users[sender]) {
db.users[sender] = {
limit: 10,
premium: false
}
}

fs.writeFileSync(dbFile, JSON.stringify(db, null, 2))

// MENU
if (command === ".menu") {

let menu = `
╭──〔 MODERN AI BOT 〕
│
├ .menu
├ .ping
├ .ai
├ .s
├ .qc
├ .premium
│
╰─────────────
`

return sock.sendMessage(from, {
text: menu
}, { quoted: msg })

}

// PING
if (command === ".ping") {

return sock.sendMessage(from, {
text: "Bot aktif dan stabil."
}, { quoted: msg })

}

// GEMINI AI
if (command === ".ai") {

if (!query) {
return sock.sendMessage(from, {
text: "Contoh: .ai apa itu bitcoin?"
}, { quoted: msg })
}

const GEMINI_API = process.env.GEMINI_API || ""

if (!GEMINI_API) {
return sock.sendMessage(from, {
text: "Gemini API belum diisi."
}, { quoted: msg })
}

try {

const response = await axios.post(
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API}`,
{
contents: [{
parts: [{
text: query
}]
}]
}
)

const result =
response.data.candidates[0].content.parts[0].text

return sock.sendMessage(from, {
text: result
}, { quoted: msg })

} catch (e) {

return sock.sendMessage(from, {
text: "AI error."
}, { quoted: msg })

}

}

// STICKER
if ([".s", ".sticker"].includes(command)) {

let mediaMessage = null

if (msg.message.imageMessage) {
mediaMessage = msg
}

if (
msg.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage
) {

mediaMessage = {
message:
msg.message.extendedTextMessage.contextInfo.quotedMessage
}

}

if (!mediaMessage) {
return sock.sendMessage(from, {
text: "Reply/kirim gambar dengan caption .s"
}, { quoted: msg })
}

const buffer = await downloadMediaMessage(
mediaMessage,
"buffer",
{},
{
logger: P({ level: "silent" }),
reuploadRequest: sock.updateMediaMessage
}
)

const sticker = new Sticker(buffer, {
pack: "Modern Bot",
author: "OpenAI",
type: "crop",
quality: 100,
background: "transparent"
})

const stickerBuffer = await sticker.toBuffer()

return sock.sendMessage(from, {
sticker: stickerBuffer
}, { quoted: msg })

}

// QC STICKER
if (command === ".qc") {

if (!query) {
return sock.sendMessage(from, {
text: "Contoh: .qc halo"
}, { quoted: msg })
}

return sock.sendMessage(from, {
text: "Sticker meme siap dikembangkan."
}, { quoted: msg })

}

// PREMIUM
if (command === ".premium") {

const isPremium = db.users[sender].premium

return sock.sendMessage(from, {
text: isPremium
? "Anda user premium."
: "Anda bukan premium."
}, { quoted: msg })

}

} catch (e) {
console.log(e)
}

})

}

startBot()
