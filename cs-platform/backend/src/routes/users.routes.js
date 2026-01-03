import { Router } from "express";
import { pool } from "../db.js";
import { auth } from "../middleware/auth.js";
import { z } from "zod";

const router = Router();

router.get("/me", auth, async (req, res) => {
    const result = await pool.query(
        "SELECT id, username, steam_id, created_at FROM users WHERE id=$1",
        [req.userId]
    );

    res.json({ user: result.rows[0] });
});

router.post("/link-steam", auth, async (req, res) => {
    const schema = z.object({
        steamId64: z.string().regex(/^\d{17}$/), // dokładnie 17 cyfr
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
        return res.status(400).json({ error: "steamId64 must be 17 digits" });
    }

    const { steamId64 } = parsed.data;

    try {
        const result = await pool.query(
            "UPDATE users SET steam_id=$1 WHERE id=$2 RETURNING id, username, steam_id",
            [steamId64, req.userId]
        );

        res.json({ ok: true, user: result.rows[0] });
    } catch {
        // np. UNIQUE violation (ktoś już użył tego SteamID)
        res.status(409).json({ error: "This SteamID is already linked" });
    }
});

router.post("/unlink-steam", auth, async (req, res) => {
    const result = await pool.query(
        "UPDATE users SET steam_id=NULL WHERE id=$1 RETURNING id, username, steam_id",
        [req.userId]
    );
    res.json({ ok: true, user: result.rows[0] });
});


export default router;
