const express = require("express")
require("dotenv").config()
const Joi = require("joi")
const JoiObjectId = require("joi-objectid")
Joi.objectid = JoiObjectId(Joi)
const users = require("./routes/users")
const initiatives = require("./routes/initiatives")
const donations = require("./routes/donations")
const cors = require("cors")
const connectMongo = require("./config/connectMongo")
const path = require("path")
const fs = require("fs")

const app = express()
app.use(express.json())
const allowedOrigins = (process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)
app.use(cors({ origin: allowedOrigins }))
app.use("/api/auth", users)
app.use("/api/initiative", initiatives)
app.use("/api/donation", donations)
const frontendBuild = path.join(__dirname, "../hedyah-platform/build")
if (fs.existsSync(frontendBuild)) {
  app.use(express.static(frontendBuild))
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith("/api/")) return next()
    res.sendFile(path.join(frontendBuild, "index.html"))
  })
}
const port = 5000

async function startServer() {
  const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI
  if (!mongoUri) {
    console.error("❌ MongoDB connection is not configured. Add MONGO_URI to .env.")
    process.exit(1)
  }

  try {
    await connectMongo(mongoUri)
    console.log("✔️ connected MongoDB successfully")
    app.listen(process.env.PORT || port, () => {
      console.log("Server is listening on port", process.env.PORT || port)
    })
  } catch (error) {
    console.error("❌ Error to connect MongoDB:", error.message)
    process.exit(1)
  }
}

startServer()
