require("dotenv").config()
const readline = require("readline")
const bcrypt = require("bcrypt")
const connectMongo = require("../config/connectMongo")
const { User, signupJoi } = require("../models/User")

function ask(label, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
    if (!hidden || !process.stdin.isTTY) {
      rl.question(label, (answer) => { rl.close(); resolve(answer.trim()) })
      return
    }
    process.stdout.write(label)
    let value = ""
    const onData = (chunk) => {
      const text = chunk.toString("utf8")
      if (text === "\r" || text === "\n" || text === "\u0004") {
        process.stdin.removeListener("data", onData)
        process.stdin.setRawMode(false)
        process.stdin.pause()
        process.stdout.write("\n")
        rl.close()
        resolve(value)
      } else if (text === "\u0003") process.exit(130)
      else if (text === "\u007f" || text === "\b") value = value.slice(0, -1)
      else value += text
    }
    process.stdin.setRawMode(true)
    process.stdin.resume()
    process.stdin.on("data", onData)
  })
}

async function main() {
  try {
    await connectMongo()
    if (await User.exists({ role: "Admin" })) {
      throw new Error("يوجد حساب Admin بالفعل. إنشاء أول حساب فقط متاح بهذا الأمر.")
    }
    const firstName = await ask("الاسم الأول: ")
    const lastName = await ask("اسم العائلة: ")
    const email = await ask("البريد الإلكتروني: ")
    const password = await ask("كلمة المرور (8 أحرف على الأقل): ", true)
    const data = { firstName, lastName, email, password }
    const validation = signupJoi.validate(data)
    if (validation.error) throw new Error(validation.error.details[0].message)
    const user = await User.create({
      ...data,
      email: email.toLowerCase(),
      password: await bcrypt.hash(password, 10),
      emailVerified: true,
      role: "Admin",
    })
    console.log(`تم إنشاء حساب Admin: ${user.email}`)
  } finally {
    const mongoose = require("mongoose")
    await mongoose.disconnect()
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1 })
