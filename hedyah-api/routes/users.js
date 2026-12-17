const express = require("express")
const bcrypt = require("bcrypt")
const jwt = require("jsonwebtoken")
const router = express.Router()
const checkAdmin = require("../middleware/checkAdmin")
const checkId = require("../middleware/checkId")
const checkUser = require("../middleware/checkUser")
const { signupJoi, User, loginJoi, profileJoi, profileEditJoi } = require("../models/User")
const { Donation } = require("../models/Donation");


/*----------------------------------------- signupAdmin -------------------------------------------------*/
router.post("/add-admin", checkAdmin, async (req, res) => {
  try {
    const { firstName, lastName, email, password } = req.body
    const result = signupJoi.validate(req.body)
    if (result.error) return res.status(400).send(result.error.details[0].message)

    const userFound = await User.findOne({ email })
    if (userFound) return res.status(400).send("user already reqistered")

    const salt = await bcrypt.genSalt(10)
    const hash = await bcrypt.hash(password, salt)

    const user = new User({
      firstName,
      lastName,
      email,
      password: hash,
      // emailVerified: false,
      role: "Admin",
    })
    await user.save()
    delete user._doc.password
    res.json(user)
  } catch (error) {
    res.status(500).send(error.message)
  }
})
/*----------------------------------------- loginAdmin -------------------------------------------------*/

router.post("/login/admin", async (req, res) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email })
    if (!user) return res.status(404).send("user not found") // اذا الايميل مو موجود في الداتا بيس رجعلي error
    if (user.role != "Admin") return res.status(403).send("you are not admin")

    const valid = await bcrypt.compare(password, user.password)
    if (!valid) return res.status(400).send("password incorrect")

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET_KEY, { expiresIn: "15d" })
    const safeUser = user.toObject()
    delete safeUser.password
    res.json({ token, user: safeUser })
  } catch (error) {
    res.status(500).send(error.message)
  }
})
/*----------------------------------------- signupUser -------------------------------------------------*/

router.post("/signup", async (req, res) => {
  try {
    const { firstName, lastName, email, password} = req.body
    const result = signupJoi.validate(req.body)
    if (result.error) return res.status(400).send(result.error.details[0].message)

    const userFound = await User.findOne({ email })
    if (userFound) return res.status(400).send("user already reqistered")

    const salt = await bcrypt.genSalt(10)
    const hash = await bcrypt.hash(password, salt)

    const isProduction = process.env.NODE_ENV === "production"
    const hasMailCredentials = Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_USER)
    if (isProduction && !hasMailCredentials) {
      return res.status(503).send("Email verification is not configured. Set BREVO_API_KEY and EMAIL_USER on the API service.")
    }

    const user = new User({
      firstName,
      lastName,
      email,
      password: hash,
      emailVerified: !isProduction,
      role: "User",
    })

    if (isProduction && hasMailCredentials) {
      const verificationToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET_KEY, { expiresIn: "15d" });
      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/$/, "");
      const verificationUrl = `${frontendUrl}/verify_email/${verificationToken}`;
      const emailResponse = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": process.env.BREVO_API_KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: "منصة هداية", email: process.env.EMAIL_USER },
          to: [{ email }],
          subject: "تأكيد البريد الإلكتروني - منصة هداية",
          htmlContent: `<div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.9"><h2>مرحبًا بك في هداية</h2><p>لإكمال إنشاء حسابك في منصة هداية، اضغطي على الزر أدناه لتأكيد بريدك الإلكتروني.</p><p><a href="${verificationUrl}" style="display:inline-block;background:#176b50;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">تأكيد البريد الإلكتروني</a></p><p>إذا لم تطلبي إنشاء الحساب، تجاهلي هذه الرسالة.</p></div>`,
        }),
      });
      if (!emailResponse.ok) {
        const emailError = await emailResponse.json().catch(() => ({}));
        console.error("Brevo rejected the verification email:", emailError.message || emailResponse.status);
        return res.status(502).send("تعذر إرسال رسالة التحقق. تحققي من مفتاح Brevo وعنوان المرسل في Render.");
      }
    }

    await user.save()
    const safeUser = user.toObject()
    delete safeUser.password
    const token = user.emailVerified
      ? jwt.sign({ id: user._id }, process.env.JWT_SECRET_KEY, { expiresIn: "15d" })
      : null
    res.status(201).json({
      user: safeUser,
      token,
      verificationRequired: !user.emailVerified,
      message: user.emailVerified ? "تم إنشاء الحساب وتسجيل الدخول." : "تحقق من بريدك الإلكتروني لإكمال التسجيل.",
    })
  } catch (error) {
    res.status(500).send(error.message)
  }
})
/*----------------------------------------- loginUser -------------------------------------------------*/

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body
    const result = loginJoi.validate(req.body)
    if (result.error) return res.status(400).send(result.error.details[0].message)

    const userFound = await User.findOne({ email })
    if (!userFound) return res.status(404).send("user not found")
    
    const valid = await bcrypt.compare(password, userFound.password)
    if (!valid) return res.status(400).send("password incorrect")

    if (!userFound.emailVerified) return res.status(403).send("user not verified, please check your email")
    const token = jwt.sign({ id: userFound._id }, process.env.JWT_SECRET_KEY, { expiresIn: "15d" })
    const safeUser = userFound.toObject()
    delete safeUser.password
    res.json({ token, user: safeUser })
  } catch (error) {
    res.status(500).send(error.message)
  }
})

router.get("/verify_email/:token", async (req, res) => {
  try {
    const decryptedToken = jwt.verify(
      req.params.token,
      process.env.JWT_SECRET_KEY
    );
    const userId = decryptedToken.id;

    const user = await User.findByIdAndUpdate(userId, {
      $set: { emailVerified: true },
    });
    if (!user) return res.status(404).send("user not found");

    res.send("user verified");
  } catch (error) {
    res.status(500).send(error.message);
  }
});

/*----------------------------------------- getProfile -------------------------------------------------*/
// هذا المسار يجلب: الاسم الأول، الاسم الأخير، الإيميل، إجمالي التبرعات، وسجلات التبرع والمفضلة بالتفصيل
router.get("/profile", checkUser, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select("-password -__v") // إخفاء البيانات غير الضرورية مثل الباسورد والـ version key
      .populate({
        path: "donationHistory",
        populate: { 
          path: "initiativeId", 
          select: "title" // يجلب اسم المبادرة التي تبرع لها المستخدم ليظهر في قائمة السجل
        }
      })
      .populate("favoriteInitiatives", "title description currentAmount"); // يجلب تفاصيل المبادرات المفضلة لعرضها كبطاقات (Cards)



    res.json(user);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.put("/change-password", checkUser, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (typeof currentPassword !== "string" || typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 120) {
      return res.status(400).json({ message: "أدخل كلمة المرور الحالية، واجعل الجديدة من 8 إلى 120 حرفًا." })
    }
    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: "الحساب غير موجود." })
    const matches = await bcrypt.compare(currentPassword, user.password)
    if (!matches) return res.status(400).json({ message: "كلمة المرور الحالية غير صحيحة." })
    user.password = await bcrypt.hash(newPassword, 10)
    await user.save()
    res.json({ message: "تم تغيير كلمة المرور بنجاح." })
  } catch (error) {
    res.status(500).json({ message: "تعذر تغيير كلمة المرور." })
  }
})

/*----------------------------------------- editProfile -------------------------------------------------*/
// هذا المسار يسمح فقط بتحديث الاسم الأول والاسم الأخير، ويحمي البيانات المالية من التعديل اليدوي
router.put("/profile", checkUser, async (req, res) => {
  try {
    const { firstName, lastName } = req.body;
    
    const result = profileEditJoi.validate(req.body);
    if (result.error) return res.status(400).send(result.error.details[0].message);

    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: { firstName, lastName } },
      { new: true }
    ).select("-password -__v"); // إرجاع البيانات المحدثة بدون الباسورد
    
    res.json(user);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get("/admins", checkAdmin, async (req, res) => {
  try {
    const user = await User.find({ role: "Admin" }).select("firstName lastName email")
    res.json(user)
  } catch (error) {
    res.status(500).send(error.message)
  }
})

/*----------------------------------------- deleteUser (خاص بالأدمن) -------------------------------------------------*/
router.delete("/users/:userId", checkAdmin, checkId, async (req, res) => {
  try {
    //  التأكد من وجود المستخدم أولاً
    const user = await User.findById(req.params.userId)
    if (!user) return res.status(404).send("user not found")

    // إذا حُذف المستخدم، نقوم بحذف كل سجلات تبرعاته تلقائياً لكي لا تتبقى بيانات معلقة (Orphaned Data)
    await Donation.deleteMany({ userId: req.params.userId })
    
    //  حذف المستخدم نفسه من قاعدة البيانات 
    await User.findByIdAndDelete(req.params.userId)
    
    res.send("user and all their donations removed")
  } catch (error) {
    res.status(500).send(error.message)
  }
})

module.exports = router

