const express = require("express");
const router = express.Router();
const checkAdmin = require("../middleware/checkAdmin");
const checkId = require("../middleware/checkId");
const { Initiative, initiativeAdd, initiativeEdit } = require("../models/Initiative");


/*----------------------------------------- addInitiative (إضافة مبادرة جديدة) -------------------------------------------------*/
router.post("/", checkAdmin, async (req, res) => {
  try {
    // استخدام التحقق الخاص بالإضافة initiativeAdd
    const result = initiativeAdd.validate(req.body);
    if (result.error) return res.status(400).send(result.error.details[0].message);

    const { title, description, targetAmount, iconType, isActive } = req.body;
    const initiative = new Initiative({
      title,
      description,
      targetAmount,
      iconType,
      isActive
    });

    await initiative.save();
    res.status(201).json(initiative);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

/*----------------------------------------- editInitiative (تعديل مبادرة) -------------------------------------------------*/
router.put("/:initiativeId", checkAdmin, checkId, async (req, res) => {
  try {
    // استخدام التحقق الخاص بالتعديل initiativeEdit
    const result = initiativeEdit.validate(req.body);
    if (result.error) return res.status(400).send(result.error.details[0].message);

    const { title, description, targetAmount, iconType, isActive } = req.body;

    const updatedInitiative = await Initiative.findByIdAndUpdate(
      req.params.initiativeId,
      { $set: { title, description, targetAmount, iconType, isActive } },
      { new: true }
    );

    if (!updatedInitiative) return res.status(404).send("Initiative not found");
    res.json(updatedInitiative);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

/*----------------------------------------- deleteInitiative (حذف مبادرة) -------------------------------------------------*/
router.delete("/:initiativeId", checkAdmin, checkId, async (req, res) => {
  try {
    const deletedInitiative = await Initiative.findByIdAndDelete(req.params.initiativeId);
    if (!deletedInitiative) return res.status(404).send("Initiative not found");
    res.send("Initiative deleted successfully");
  } catch (error) {
    res.status(500).send(error.message);
  }
});

/*----------------------------------------- getAllInitiatives (جلب كل المبادرات) -------------------------------------------------*/
router.get("/allInitiative", async (req, res) => {
  try {
    const initiatives = await Initiative.find().select("-__v");
    res.json(initiatives);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

/*----------------------------------------- getSingleInitiative (جلب مبادرة واحدة) -------------------------------------------------*/
router.get("/:initiativeId", checkId, async (req, res) => {
  try {
    const initiative = await Initiative.findById(req.params.initiativeId).select("-__v");
    if (!initiative) return res.status(404).send("Initiative not found");
    res.json(initiative);
  } catch (error) {
    res.status(500).send(error.message);
  }
});

module.exports = router;