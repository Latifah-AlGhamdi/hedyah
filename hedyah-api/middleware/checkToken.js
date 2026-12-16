const jwt = require("jsonwebtoken")
const { User } = require("../models/User")

const checkToken = async (req, res, next) => {
  try {
    const token = req.header("Authorization") // Authorizationعرفنا التوكن استخرجنا الهيدر
    if (!token) return res.status(401).send("token is missing") // اذا ليست التوكن رجعلي

    const decryptedToken = jwt.verify(token, process.env.JWT_SECRET_KEY) // فكينا التشفيرالتوكن والسيكرتي
    const userId = decryptedToken.id // خذينا id من فك التشفير

    const user = await User.findById(userId) // اوجدنا اليوزر باليوزر اي دي
    if (!user) return res.status(404).send("user not found") // انت قاعد تبحث عن يوزر ماهو موجود
    req.userId = userId //مثل req.body خزنا فيها userId
    //عشان نقدر نستخرجها في البروفايل لمن نوجد اليوزر
    next()
  } catch (error) {
    res.status(500).send(error.message)
  }
}
module.exports.checkToken = checkToken