const express = require("express");
const Incident = require("../models/Incident");
const { requireAuth } = require("../middleware/auth");
const { requireRole } = require("../middleware/requireRole");

const router = express.Router();

// All incidents (admin)
router.get("/incidents", requireAuth, requireRole("admin"), async (req, res) => {
    const incidents = await Incident.find({})
        .sort({ createdAt: -1 })
        .populate("reportedBy", "name email")
        .populate("assignedTo", "name email")
        .lean();

    res.json({ incidents });
});

// Update incident (admin)
router.patch("/incidents/:id", requireAuth, requireRole("admin"), async (req, res) => {
    const { status, assignedDepartment, assignedTo } = req.body || {};
    const update = {};

    if (status) update.status = status;
    if (assignedDepartment !== undefined) update.assignedDepartment = assignedDepartment;
    if (assignedTo !== undefined) update.assignedTo = assignedTo || null;

    if (status === "resolved") update.resolvedAt = new Date();
    if (status && status !== "resolved") update.resolvedAt = null;

    const incident = await Incident.findByIdAndUpdate(req.params.id, update, { new: true }).lean();
    if (!incident) return res.status(404).json({ message: "Not found" });

    res.json({ incident });
});

// Add internal note (admin)
router.post("/incidents/:id/notes", requireAuth, requireRole("admin"), async (req, res) => {
    const { text } = req.body || {};
    if (!text || !String(text).trim()) return res.status(400).json({ message: "Missing text" });

    const incident = await Incident.findById(req.params.id);
    if (!incident) return res.status(404).json({ message: "Not found" });

    incident.internalNotes.push({ text: String(text).trim(), by: req.user.userId });
    await incident.save();

    res.status(201).json({ notes: incident.internalNotes });
});

module.exports = router;
