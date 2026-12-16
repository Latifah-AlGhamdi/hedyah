const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const checkUser = require("../middleware/checkUser");
const checkAdmin = require("../middleware/checkAdmin");
const checkId = require("../middleware/checkId");
const { Donation, donationJoi } = require("../models/Donation");
const { User } = require("../models/User");
const { Initiative } = require("../models/Initiative");

router.post("/intent", checkUser, async (req, res) => {
  try {
    const validation = donationJoi.validate(req.body);
    if (validation.error) return res.status(400).send(validation.error.details[0].message);
    if (!mongoose.Types.ObjectId.isValid(req.body.initiativeId)) {
      return res.status(400).send("معرّف المبادرة غير صالح");
    }

    const secretKey = process.env.MOYASAR_SECRET_KEY;
    const publishableKey = process.env.MOYASAR_PUBLISHABLE_KEY;
    if (!secretKey || !publishableKey) {
      return res.status(503).json({ message: "Moyasar test keys are not configured on the API." });
    }
    const testMode = secretKey.startsWith("sk_test_") && publishableKey.startsWith("pk_test_");
    const liveMode = secretKey.startsWith("sk_live_") && publishableKey.startsWith("pk_live_");
    if (!testMode && !liveMode) {
      return res.status(503).json({ message: "Moyasar publishable and secret keys must use the same mode." });
    }

    const [initiative, user] = await Promise.all([
      Initiative.findById(req.body.initiativeId),
      User.findById(req.userId),
    ]);
    if (!initiative || !initiative.isActive) return res.status(404).send("المبادرة غير متاحة");
    if (!user) return res.status(404).send("المستخدم غير موجود");

    if (initiative.isDemo && !secretKey.startsWith("sk_test_")) {
      return res.status(400).json({ message: "لا يمكن تحصيل دفعة حقيقية لمبادرة تجريبية." });
    }

    const donation = await Donation.create({
      userId: user._id,
      initiativeId: initiative._id,
      amount: validation.value.amount,
      paymentStatus: "pending",
    });
    user.donationHistory.push(donation._id);
    await user.save();

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
    const callbackUrl = new URL("/payment-return", frontendUrl).toString();
    const intentResponse = await fetch("https://api.moyasar.com/v1/payment_intents", {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(validation.value.amount * 100),
        currency: "SAR",
        description: `Hedyah donation ${donation._id}`,
        callback_url: callbackUrl,
        metadata: { donationId: String(donation._id), userId: String(user._id) },
      }),
    });
    const intent = await intentResponse.json().catch(() => ({}));
    if (!intentResponse.ok || !intent.id || !intent.client_secret) {
      donation.paymentStatus = "failed";
      await donation.save();
      return res.status(502).json({ message: intent.message || "تعذر إنشاء جلسة الدفع لدى Moyasar." });
    }

    donation.paymentIntentId = intent.id;
    await donation.save();
    return res.status(201).json({
      id: intent.id,
      clientSecret: intent.client_secret,
      amount: intent.amount,
      currency: intent.currency,
      publishableKey,
      callbackUrl,
      donationId: String(donation._id),
    });
  } catch (error) {
    return res.status(500).send(error.message);
  }
});

router.post("/confirm", checkUser, async (req, res) => {
  try {
    const paymentId = req.body.paymentId;
    if (typeof paymentId !== "string" || !/^[0-9a-f-]{36}$/i.test(paymentId)) {
      return res.status(400).json({ message: "معرّف الدفع غير صالح." });
    }
    const secretKey = process.env.MOYASAR_SECRET_KEY;
    if (!secretKey) return res.status(503).json({ message: "Moyasar secret key is not configured." });

    const paymentResponse = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`,
        Accept: "application/json",
      },
    });
    const payment = await paymentResponse.json().catch(() => ({}));
    if (!paymentResponse.ok) return res.status(502).json({ message: "تعذر التحقق من الدفع لدى Moyasar." });

    const donation = await Donation.findOne({
      _id: payment.metadata?.donationId,
      userId: req.userId,
    });
    if (!donation || !donation.paymentIntentId) return res.status(404).json({ message: "طلب المساهمة غير موجود لهذا الحساب." });
    if (payment.amount !== Math.round(donation.amount * 100) || payment.currency !== "SAR") {
      return res.status(400).json({ message: "بيانات المبلغ أو العملة لا تطابق الطلب." });
    }
    if (payment.status !== "paid") {
      if (["failed", "expired", "refunded", "voided"].includes(payment.status)) {
        await Donation.updateOne({ _id: donation._id, paymentStatus: "pending" }, { $set: { paymentStatus: "failed", moyasarPaymentId: payment.id } });
      }
      return res.json({ status: payment.status, message: "لم يؤكد Moyasar اكتمال الدفع." });
    }

    const confirmed = await Donation.findOneAndUpdate(
      { _id: donation._id, paymentStatus: "pending" },
      { $set: { paymentStatus: "success", moyasarPaymentId: payment.id } },
      { new: true }
    );
    if (confirmed) {
      await Promise.all([
        Initiative.findByIdAndUpdate(donation.initiativeId, { $inc: { currentAmount: donation.amount } }),
        User.findByIdAndUpdate(req.userId, { $inc: { totalDonations: donation.amount } }),
      ]);
    }
    return res.json({ status: "paid", message: "تم تأكيد الدفع وتسجيل المساهمة." });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
});

router.get("/mine", checkUser, async (req, res) => {
  try {
    const donations = await Donation.find({ userId: req.userId })
      .populate("initiativeId", "title targetAmount currentAmount")
      .sort({ createdAt: -1 });
    res.json(donations);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get("/allDonation", checkAdmin, async (req, res) => {
  try {
    const donations = await Donation.find()
      .populate("userId", "firstName lastName email")
      .populate("initiativeId", "title")
      .sort({ createdAt: -1 });
    res.json(donations);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

router.get("/:id", checkAdmin, checkId, async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate("userId", "firstName lastName email")
      .populate("initiativeId", "title");
    if (!donation) return res.status(404).send("Donation not found");
    res.json(donation);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

module.exports = router;
