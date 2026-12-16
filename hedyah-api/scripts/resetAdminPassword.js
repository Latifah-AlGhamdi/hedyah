require("dotenv").config()
const readline = require("readline")
const bcrypt = require("bcrypt")
const mongoose = require("mongoose")
const connectMongo = require("../config/connectMongo")
const { User } = require("../models/User")

function ask(label, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    if (!hidden || !process.stdin.isTTY) return rl.question(label, (answer) => { rl.close(); resolve(answer.trim()) })
    process.stdout.write(label)
    let value = ""
    const onData = (chunk) => {
      const char = chunk.toString("utf8")
      if (char === "\r" || char === "\n" || char === "\u0004") {
        process.stdin.removeListener("data", onData); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write("\n"); rl.close(); resolve(value)
      } else if (char === "\u0003") process.exit(130)
      else if (char === "\u007f" || char === "\b") value = value.slice(0, -1)
      else value += char
    }
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on("data", onData)
  })
}

async function main() {
  try {
    await connectMongo()
    const email = (await ask("البريد الإلكتروني لحساب المشرف: ")).toLowerCase()
    const user = await User.findOne({ email, role: "Admin" })
    if (!user) throw new Error("لم يتم العثور على حساب Admin بهذا البريد.")
    const password = await ask("كلمة المرور الجديدة (8 أحرف على الأقل): ", true)
    if (password.length < 8 || password.length > 120) throw new Error("يجب أن تكون كلمة المرور بين 8 و120 حرفًا.")
    user.password = await bcrypt.hash(password, 10)
    await user.save()
    console.log("تم تحديث كلمة مرور المشرف. سجل الدخول بكلمة المرور الجديدة.")
  } finally { await mongoose.disconnect() }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
