const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

function signToken(user) {
    return jwt.sign(
        { userId: user._id.toString(), role: user.role, name: user.name, email: user.email },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
    );
}

// Register (resident)
router.post("/register", async (req, res) => {
    try {
        const { name, email, password } = req.body || {};
        if (!name || !email || !password) return res.status(400).json({ message: "Missing fields" });
        if (String(password).length < 6) return res.status(400).json({ message: "Password too short" });

        const exists = await User.findOne({ email: String(email).toLowerCase() });
        if (exists) return res.status(409).json({ message: "Email already in use" });

        const passwordHash = await bcrypt.hash(String(password), 10);
        const user = await User.create({ name, email, passwordHash, role: "resident" });

        const token = signToken(user);
        res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
});

// Login (resident/admin)
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body || {};
        if (!email || !password) return res.status(400).json({ message: "Missing fields" });

        const user = await User.findOne({ email: String(email).toLowerCase() });
        if (!user) return res.status(401).json({ message: "Invalid credentials" });

        const ok = await bcrypt.compare(String(password), user.passwordHash);
        if (!ok) return res.status(401).json({ message: "Invalid credentials" });

        const token = signToken(user);
        res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
    } catch {
        res.status(500).json({ message: "Server error" });
    }
});

// Me
router.get("/me", requireAuth, async (req, res) => {
    res.json({ user: req.user });
});

module.exports = router;
