const mongoose = require("mongoose")

const Joi = require("joi")



const userSchema = new mongoose.Schema({
    firstName: String,
    lastName: String,
    email: String,
    emailVerified:{
        type:Boolean,
        default: false,
    },
    password: String,
    totalDonations: {//إجمالي التبرعات
        type: Number,
        default:0,
    },
    donationHistory:[{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Donation'
    }],
    favoriteInitiatives:[{//المبادرات المفضلة
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Initiative'
    }],

    role: {
    type: String,
    enum: ["Admin", "User",],
    default: "User",
  },
},{timestamps: true}
)
const signupJoi = Joi.object({
    firstName: Joi.string().min(2).max(100).required(),
    lastName: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(8).max(120).required(),
})

const loginJoi = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().min(8).max(120).required(),
})

const profileJoi = Joi.object({
   firstName: Joi.string().min(2).max(100).required(),
   lastName: Joi.string().min(2).max(100).required(),
   password: Joi.string().min(8).max(120).required(),
})
const profileEditJoi = Joi.object({
  firstName: Joi.string().min(2).max(100),
  lastName: Joi.string().min(2).max(100).allow(""),
})

const forgotPasswordJoi = Joi.object({
  email: Joi.string().email().required(),
})

const resetPasswordJoi = Joi.object({
  password: Joi.string().min(8).max(120).required(),
})


const User = mongoose.model("User", userSchema)

module.exports.User = User
module.exports.signupJoi = signupJoi
module.exports.loginJoi = loginJoi
module.exports.profileJoi = profileJoi
module.exports.profileEditJoi = profileEditJoi
module.exports.forgotPasswordJoi = forgotPasswordJoi
module.exports.resetPasswordJoi = resetPasswordJoi
