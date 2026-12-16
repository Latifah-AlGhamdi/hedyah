const dns = require("dns")
const mongoose = require("mongoose")

async function connectMongo(uri = process.env.MONGO_URI || process.env.MONGODB_URI) {
  if (!uri) throw new Error("MONGO_URI is missing")

  if (process.env.MONGO_DNS_SERVER) {
    dns.setServers([process.env.MONGO_DNS_SERVER])
  }

  if (!uri.startsWith("mongodb+srv://")) {
    return mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 })
  }

  // Resolve Atlas SRV records directly. Some Windows DNS proxies time out on
  // the optional TXT lookup used by the driver's mongodb+srv resolver.
  const parsed = new URL(uri)
  const records = await dns.promises.resolveSrv(`_mongodb._tcp.${parsed.hostname}`)
  if (!records.length) throw new Error("MongoDB Atlas did not return any SRV hosts")

  const hosts = records.map(({ name, port }) => `${name}:${port}`).join(",")
  const credentials = parsed.username ? `${parsed.username}:${parsed.password}@` : ""
  const options = new URLSearchParams(parsed.searchParams)
  options.set("tls", "true")
  options.set("authSource", "admin")
  const standardUri = `mongodb://${credentials}${hosts}${parsed.pathname || "/"}?${options.toString()}`

  return mongoose.connect(standardUri, { serverSelectionTimeoutMS: 15000 })
}

module.exports = connectMongo
