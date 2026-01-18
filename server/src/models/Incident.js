const mongoose = require("mongoose");

const NoteSchema = new mongoose.Schema(
    {
        text: { type: String, required: true, trim: true },
        by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        at: { type: Date, default: Date.now }
    },
    { _id: false }
);

const IncidentSchema = new mongoose.Schema(
    {
        description: { type: String, required: true, trim: true, maxlength: 2000 },
        category: {
            type: String,
            required: true,
            enum: ["pothole", "streetlight", "trash", "noise", "vandalism", "other"]
        },
        severity: { type: Number, required: true, min: 1, max: 5 },
        status: { type: String, enum: ["new", "in_progress", "resolved"], default: "new" },

        // GeoJSON point
        location: {
            type: { type: String, enum: ["Point"], default: "Point" },
            coordinates: { type: [Number], required: true } // [lng, lat]
        },

        mediaUrls: { type: [String], default: [] },

        reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        assignedDepartment: { type: String, default: "" },
        assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

        internalNotes: { type: [NoteSchema], default: [] },
        resolvedAt: { type: Date, default: null }
    },
    { timestamps: true }
);

IncidentSchema.index({ location: "2dsphere" });
IncidentSchema.index({ status: 1, category: 1, createdAt: -1 });

module.exports = mongoose.model("Incident", IncidentSchema);
