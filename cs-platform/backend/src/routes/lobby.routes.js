import { Router } from "express";
import { pool } from "../db.js";
import { auth } from "../middleware/auth.js";

const router = Router();

function makeCode(len = 8) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
}

function pickTwoDistinct(arr) {
    if (arr.length < 2) return null;
    const a = arr[Math.floor(Math.random() * arr.length)];
    let b = arr[Math.floor(Math.random() * arr.length)];
    while (b === a) b = arr[Math.floor(Math.random() * arr.length)];
    return [a, b];
}

async function getLobbyByCode(code) {
    const lobbyRes = await pool.query(
        `
    SELECT 
      id, 
      code, 
      owner_id, 
      status, 
      created_at, 
      captain_a_user_id, 
      captain_b_user_id, 
      draft_turn,
      connect_cmd,
      match_id,
      match_map
    FROM lobbies 
    WHERE code=$1
    `,
        [code]
    );
    return lobbyRes.rows[0] || null;
}

async function getMembers(lobbyId) {
    const membersRes = await pool.query(
        `
            SELECT u.id, u.username, u.steam_id, lm.team
            FROM lobby_members lm
                     JOIN users u ON u.id = lm.user_id
            WHERE lm.lobby_id=$1
            ORDER BY lm.joined_at ASC
        `,
        [lobbyId]
    );
    return membersRes.rows;
}

async function maybeAutoStartDraft(lobbyId) {
    const lobbyRes = await pool.query(
        "SELECT id, status, captain_a_user_id, captain_b_user_id FROM lobbies WHERE id=$1",
        [lobbyId]
    );
    const lobby = lobbyRes.rows[0];
    if (!lobby) return;

    // draft startujemy tylko z OPEN
    if (lobby.status !== "OPEN") return;

    // jeśli już są kapitanowie, to draft już był startowany
    if (lobby.captain_a_user_id || lobby.captain_b_user_id) return;

    const countRes = await pool.query(
        "SELECT COUNT(*)::int AS c FROM lobby_members WHERE lobby_id=$1",
        [lobbyId]
    );
    const count = countRes.rows[0]?.c ?? 0;

    // Start draftu przy 10 osobach (u Ciebie chwilowo 4 do testu)
    if (count < 4) return;

    const membersRes = await pool.query(
        "SELECT user_id FROM lobby_members WHERE lobby_id=$1 ORDER BY joined_at ASC",
        [lobbyId]
    );
    const userIds = membersRes.rows.map((r) => r.user_id);

    const picked = pickTwoDistinct(userIds);
    if (!picked) return;

    const [captA, captB] = picked;

    await pool.query(
        `
            UPDATE lobbies
            SET status='DRAFT',
                captain_a_user_id=$2,
                captain_b_user_id=$3,
                draft_turn='A'
            WHERE id=$1
        `,
        [lobbyId, captA, captB]
    );

    // czyścimy teamy (na wypadek testów)
    await pool.query("UPDATE lobby_members SET team=NULL WHERE lobby_id=$1", [lobbyId]);

    // przypisujemy kapitanów do teamów
    await pool.query(
        "UPDATE lobby_members SET team='A' WHERE lobby_id=$1 AND user_id=$2",
        [lobbyId, captA]
    );
    await pool.query(
        "UPDATE lobby_members SET team='B' WHERE lobby_id=$1 AND user_id=$2",
        [lobbyId, captB]
    );
}

/**
 * GET /api/lobbies
 * lista publicznych lobby (OPEN i >0 graczy)
 */
router.get("/", auth, async (req, res) => {
    try {
        const result = await pool.query(
            `
                SELECT
                    l.id,
                    l.code,
                    l.owner_id,
                    l.status,
                    l.created_at,
                    l.connect_cmd,
                    l.match_id,
                    l.match_map,
                    COUNT(lm.user_id)::int AS players_count
                FROM lobbies l
                         LEFT JOIN lobby_members lm ON lm.lobby_id = l.id
                GROUP BY l.id
                HAVING COUNT(lm.user_id) > 0
                   AND l.status = 'OPEN'
                ORDER BY l.created_at DESC
                    LIMIT 20
            `
        );

        res.json({ lobbies: result.rows });
    } catch (err) {
        console.error("LIST LOBBIES ERROR:", err);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

/**
 * POST /api/lobbies
 * tworzy lobby i dodaje ownera jako member
 */
router.post("/", auth, async (req, res) => {
    let code = makeCode(8);

    for (let i = 0; i < 5; i++) {
        const exists = await pool.query("SELECT 1 FROM lobbies WHERE code=$1", [code]);
        if (exists.rowCount === 0) break;
        code = makeCode(8);
    }

    const lobbyRes = await pool.query(
        "INSERT INTO lobbies (code, owner_id) VALUES ($1, $2) RETURNING id, code, status",
        [code, req.userId]
    );

    const lobby = lobbyRes.rows[0];

    await pool.query("INSERT INTO lobby_members (lobby_id, user_id) VALUES ($1, $2)", [
        lobby.id,
        req.userId,
    ]);

    res.json({ lobby });
});

/**
 * POST /api/lobbies/:code/join
 * dołącza do lobby po kodzie
 * + auto start draftu gdy jest 10 osób
 */
router.post("/:code/join", auth, async (req, res) => {
    const { code } = req.params;

    const lobbyRes = await pool.query("SELECT id, status FROM lobbies WHERE code=$1", [code]);
    const lobby = lobbyRes.rows[0];

    if (!lobby) return res.status(404).json({ error: "Lobby not found" });
    if (lobby.status !== "OPEN") return res.status(409).json({ error: "Lobby not open" });

    await pool.query(
        "INSERT INTO lobby_members (lobby_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [lobby.id, req.userId]
    );

    await maybeAutoStartDraft(lobby.id);

    res.json({ ok: true });
});

/**
 * GET /api/lobbies/:code
 * zwraca lobby + listę memberów
 * ✅ teraz zwraca też connect_cmd / match_id / match_map
 */
router.get("/:code", auth, async (req, res) => {
    const { code } = req.params;

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });

    const members = await getMembers(lobby.id);

    res.json({ lobby, members });
});

/**
 * GET /api/lobbies/:code/draft
 * stan draftu + teamy + gracze do wyboru
 */
router.get("/:code/draft", auth, async (req, res) => {
    const { code } = req.params;

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });
    if (lobby.status !== "DRAFT") return res.status(409).json({ error: "Draft not active" });

    const members = await getMembers(lobby.id);

    const captainA = members.find((m) => m.id === lobby.captain_a_user_id) || null;
    const captainB = members.find((m) => m.id === lobby.captain_b_user_id) || null;

    const available = members.filter((m) => !m.team);

    res.json({
        draft: {
            status: lobby.status,
            turn: lobby.draft_turn,
            captainA: captainA ? { id: captainA.id, username: captainA.username } : null,
            captainB: captainB ? { id: captainB.id, username: captainB.username } : null,
        },
        teams: {
            A: members.filter((m) => m.team === "A").map((m) => ({ id: m.id, username: m.username })),
            B: members.filter((m) => m.team === "B").map((m) => ({ id: m.id, username: m.username })),
        },
        available: available.map((m) => ({ id: m.id, username: m.username })),
    });
});

/**
 * POST /api/lobbies/:code/draft/pick
 * body: { userId }
 */
router.post("/:code/draft/pick", auth, async (req, res) => {
    const { code } = req.params;
    const { userId } = req.body || {};

    if (!userId) return res.status(400).json({ error: "Missing userId" });

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });
    if (lobby.status !== "DRAFT") return res.status(409).json({ error: "Draft not active" });

    const turn = lobby.draft_turn; // 'A' / 'B'

    const requesterIsCaptain =
        (turn === "A" && lobby.captain_a_user_id === req.userId) ||
        (turn === "B" && lobby.captain_b_user_id === req.userId);

    if (!requesterIsCaptain) {
        return res.status(403).json({ error: "Not your turn" });
    }

    const memberRes = await pool.query(
        "SELECT team FROM lobby_members WHERE lobby_id=$1 AND user_id=$2",
        [lobby.id, userId]
    );

    if (memberRes.rowCount === 0) return res.status(404).json({ error: "User not in lobby" });
    if (memberRes.rows[0].team) return res.status(409).json({ error: "User already picked" });

    await pool.query("UPDATE lobby_members SET team=$3 WHERE lobby_id=$1 AND user_id=$2", [
        lobby.id,
        userId,
        turn,
    ]);

    const nextTurn = turn === "A" ? "B" : "A";
    await pool.query("UPDATE lobbies SET draft_turn=$2 WHERE id=$1", [lobby.id, nextTurn]);

    // czy draft skończony (5v5)
    const countsRes = await pool.query(
        `
            SELECT
                SUM(CASE WHEN team='A' THEN 1 ELSE 0 END)::int AS a,
                    SUM(CASE WHEN team='B' THEN 1 ELSE 0 END)::int AS b,
                    SUM(CASE WHEN team IS NULL THEN 1 ELSE 0 END)::int AS left
            FROM lobby_members
            WHERE lobby_id=$1
        `,
        [lobby.id]
    );

    const { a, b, left } = countsRes.rows[0];

    // docelowo 5v5, draft kończy się jak nie ma wolnych
    if (a >= 5 && b >= 5 && left === 0) {
        await pool.query("UPDATE lobbies SET status='READY' WHERE id=$1", [lobby.id]);
    }

    res.json({ ok: true, nextTurn });
});

export default router;
