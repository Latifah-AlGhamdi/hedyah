const mongoose = require("mongoose")
const Joi = require("joi")

const initiativeSchema = new mongoose.Schema({
    title: String, 
    description : String, 
    targetAmount : Number, // الاعتماد الرسمي للحقل المستهدف
    currentAmount : { 
        type: Number,
        default: 0
    },
    iconType: {
        type : String,
        default: "gift"
    },
    isDemo: {
        type: Boolean,
        default: false
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {timestamps: true})

const initiativeAdd = Joi.object({
    title: Joi.string().min(5).max(200).required(),
    description: Joi.string().min(5).required(),
    targetAmount: Joi.number().min(10).required(),
    iconType: Joi.string().optional(),
    isActive: Joi.boolean().optional()
})

const initiativeEdit = Joi.object({
    title: Joi.string().min(5).max(200).required(),
    description: Joi.string().min(5).max(1000).required(),
    targetAmount: Joi.number().min(10).required(),
    iconType: Joi.string().optional(),
    isActive: Joi.boolean().optional()
})

const Initiative = mongoose.model("Initiative", initiativeSchema)

module.exports.Initiative = Initiative
module.exports.initiativeAdd = initiativeAdd
module.exports.initiativeEdit = initiativeEdit
