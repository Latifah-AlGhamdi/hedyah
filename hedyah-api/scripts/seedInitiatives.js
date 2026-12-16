require("dotenv").config()
const mongoose = require("mongoose")
const { Initiative } = require("../models/Initiative")
const connectMongo = require("../config/connectMongo")

const initiatives = [
  {
    title: "تهيئة المساجد للمصلين",
    description: "مبادرة تجريبية لدعم تهيئة مرافق المساجد وتحسين تجربة المصلين.",
    targetAmount: 120000,
    currentAmount: 0,
    iconType: "mosque",
    isActive: true,
    isDemo: true,
  },
  {
    title: "سقيا ضيوف بيوت الله",
    description: "مبادرة تجريبية لتوفير مياه الشرب في المساجد ومرافقها.",
    targetAmount: 80000,
    currentAmount: 0,
    iconType: "water",
    isActive: true,
    isDemo: true,
  },
  {
    title: "مكتبة المسجد المعرفية",
    description: "مبادرة تجريبية لإثراء مكتبات المساجد بمصادر معرفية نافعة.",
    targetAmount: 65000,
    currentAmount: 0,
    iconType: "book",
    isActive: true,
    isDemo: true,
  },
]

async function seed() {
  await connectMongo()

  for (const initiative of initiatives) {
    await Initiative.updateOne(
      { title: initiative.title, isDemo: true },
      { $setOnInsert: initiative },
      { upsert: true }
    )
  }

  console.log(`Seeded ${initiatives.length} demo initiatives (safe to run again).`)
  await mongoose.disconnect()
}

seed().catch(async (error) => {
  console.error("Unable to seed initiatives:", error.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
