import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { pool } from "../db.js";

const router = Router();

/* ---------- REGISTER ---------- */
const registerSchema = z.object({
    username: z.string().min(3).max(32),
    password: z.string().min(6).max(128),
});

router.post("/register", async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "Invalid data" });
    }

    const { username, password } = parsed.data;
    const hash = await bcrypt.hash(password, 10);

    try {
        const result = await pool.query(
            "INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username",
            [username, hash]
        );

        res.json({ user: result.rows[0] });
    } catch {
        res.status(409).json({ error: "Username already exists" });
    }
});

/* ---------- LOGIN ---------- */
const loginSchema = z.object({
    username: z.string(),
    password: z.string(),
});

router.post("/login", async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "Invalid data" });
    }

    const { username, password } = parsed.data;

    const result = await pool.query(
        "SELECT id, password_hash FROM users WHERE username=$1",
        [username]
    );

    const user = result.rows[0];
    if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
        return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
        { userId: user.id },
        process.env.JWT_SECRET,
        { expiresIn: "7d" }
    );

    res.json({ token });
});

export default router;
