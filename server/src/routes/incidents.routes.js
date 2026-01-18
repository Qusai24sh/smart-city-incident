const express = require("express");
const multer = require("multer");
const path = require("path");
const Incident = require("../models/Incident");
const { requireAuth } = require("../middleware/auth");
const { isValidLngLat } = require("../utils/validators");

const router = express.Router();

// uploads config (local)
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, path.join(process.cwd(), "uploads")),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || "");
        const safeExt = ext && ext.length <= 8 ? ext : "";
        cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${safeExt}`);
    }
});
const upload = multer({ storage });

// Create incident (resident)
router.post("/", requireAuth, upload.array("media", 3), async (req, res) => {
    try {
        const { description, category, severity, lng, lat } = req.body || {};

        const sev = Number(severity);
        const lngNum = Number(lng);
        const latNum = Number(lat);

        if (!description || !category || !severity) {
            return res.status(400).json({ message: "Missing fields" });
        }
        if (!Number.isFinite(sev) || sev < 1 || sev > 5) {
            return res.status(400).json({ message: "Invalid severity" });
        }
        if (!isValidLngLat(lngNum, latNum)) {
            return res.status(400).json({ message: "Invalid location" });
        }

        const mediaUrls = (req.files || []).map(f => `/uploads/${f.filename}`);

        const incident = await Incident.create({
            description,
            category,
            severity: sev,
            location: { type: "Point", coordinates: [lngNum, latNum] },
            mediaUrls,
            reportedBy: req.user.userId
        });

        res.status(201).json({ incident });
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
});

// My incidents
router.get("/mine", requireAuth, async (req, res) => {
    const incidents = await Incident.find({ reportedBy: req.user.userId })
        .sort({ createdAt: -1 })
        .select("-internalNotes")
        .lean();
    res.json({ incidents });
});

// Public map/list with filters
// ?category=&status=&from=&to=&bbox=minLng,minLat,maxLng,maxLat
router.get("/", async (req, res) => {
    const { category, status, from, to, bbox } = req.query;

    const filter = {};
    if (category) filter.category = category;
    if (status) filter.status = status;

    if (from || to) {
        filter.createdAt = {};
        if (from) filter.createdAt.$gte = new Date(from);
        if (to) filter.createdAt.$lte = new Date(to);
    }

    if (bbox) {
        const parts = String(bbox).split(",").map(Number);
        if (parts.length === 4 && parts.every(Number.isFinite)) {
            const [minLng, minLat, maxLng, maxLat] = parts;
            filter.location = {
                $geoWithin: {
                    $box: [
                        [minLng, minLat],
                        [maxLng, maxLat]
                    ]
                }
            };
        }
    }

    const incidents = await Incident.find(filter)
        .sort({ createdAt: -1 })
        .select("-internalNotes")
        .lean();

    res.json({ incidents });
});

// Incident details (if resident: only if owner; admin handled in admin routes)
router.get("/:id", requireAuth, async (req, res) => {
    const incident = await Incident.findById(req.params.id).lean();
    if (!incident) return res.status(404).json({ message: "Not found" });

    const isOwner = String(incident.reportedBy) === String(req.user.userId);
    if (!isOwner && req.user.role !== "admin") return res.status(403).json({ message: "Forbidden" });

    // hide internal notes for residents
    if (req.user.role !== "admin") delete incident.internalNotes;

    res.json({ incident });
});

module.exports = router;
