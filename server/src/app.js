require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const { connectDB } = require("./db");

const authRoutes = require("./routes/auth.routes");
const incidentsRoutes = require("./routes/incidents.routes");
const adminRoutes = require("./routes/admin.routes");

const app = express();

app.use(cors());
app.use(express.json());

// serve uploaded files
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/incidents", incidentsRoutes);
app.use("/api/admin", adminRoutes);

const port = process.env.PORT || 4000;

(async () => {
    try {
        await connectDB(process.env.MONGO_URI);
        app.listen(port, () => console.log(`✅ Server running on http://localhost:${port}`));
    } catch (err) {
        console.error("❌ Failed to start:", err);
        process.exit(1);
    }
})();
