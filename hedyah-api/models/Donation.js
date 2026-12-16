const mongoose = require("mongoose")
const Joi = require("joi")

const donationSchema = new mongoose.Schema({
    userId:{ // ربط التبرع بالمستخدم الذي قام بالعملية
    type:mongoose.Types.ObjectId,
    ref:"User"
  },
  initiativeId:{// ربط التبرع بالمبادرة المستهدفة
    type:mongoose.Types.ObjectId,
    ref:"Initiative"
  },
  amount: { //  تحديد المبلغ المتبرع به
    type: Number,
    required: true,
    min: [1, "يجب أن يكون مبلغ التبرع 1 ريال على الأقل"]
  },
  paymentStatus: { //حالة الدفع (مثلاً: ناجحة، معلقة، فشلت) 
        type: String,
        enum: ["success", "pending", "failed"],
        default: "pending"
    },
  paymentIntentId: { type: String, index: true },
  moyasarPaymentId: { type: String, unique: true, sparse: true },
}, { 
    //  إضافة timestamps لتسجيل وقت التبرع تلقائياً (createdAt هو وقت التبرع)
    timestamps: true 
})

const donationJoi = Joi.object({
    initiativeId: Joi.string().hex().length(24).required(),
    //  الشرط الذي طلبتِهِ لمبلغ التبرع: يجب أن يكون رقماً ولا يقل عن 1 ريال
    amount: Joi.number().min(1).precision(2).required().messages({
        "number.min": "يجب أن يكون مبلغ التبرع 1 ريال على الأقل",
        "any.required": "حقل مبلغ التبرع مطلوب"
    }),
    //  حالة الدفع (اختياري، ويجب أن يكون ضمن الخيارات المحددة فقط)
})



const Donation = mongoose.model("Donation", donationSchema);

// لتصديره واستخدامه في الـ Routes أو الـ Middleware
module.exports.Donation = Donation
module.exports.donationJoi = donationJoi


