import { Router } from "express";
import { z } from "zod";
import { pool } from "../db.js";
import { auth } from "../middleware/auth.js";

const router = Router();

async function getLobbyByCode(code) {
    const res = await pool.query("SELECT id, code, owner_id, status FROM lobbies WHERE code=$1", [code]);
    return res.rows[0];
}

async function isMember(lobbyId, userId) {
    const res = await pool.query(
        "SELECT 1 FROM lobby_members WHERE lobby_id=$1 AND user_id=$2",
        [lobbyId, userId]
    );
    return res.rowCount > 0;
}

/**
 * SETUP + START VETO by usernames (MVP)
 * body: { teamACaptainUsername, teamBCaptainUsername }
 */
router.post("/:code/setup", auth, async (req, res) => {
    const { code } = req.params;

    const schema = z.object({
        teamACaptainUsername: z.string().min(3).max(32),
        teamBCaptainUsername: z.string().min(3).max(32),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid data" });

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });

    if (lobby.owner_id !== req.userId) return res.status(403).json({ error: "Only owner can setup" });

    const lobbyId = lobby.id;

    const { teamACaptainUsername, teamBCaptainUsername } = parsed.data;

    const aUserRes = await pool.query("SELECT id FROM users WHERE username=$1", [teamACaptainUsername]);
    const bUserRes = await pool.query("SELECT id FROM users WHERE username=$1", [teamBCaptainUsername]);

    const aUser = aUserRes.rows[0];
    const bUser = bUserRes.rows[0];

    if (!aUser || !bUser) return res.status(404).json({ error: "Captain username not found" });
    if (aUser.id === bUser.id) return res.status(400).json({ error: "Captains must be different" });

    const aOk = await isMember(lobbyId, aUser.id);
    const bOk = await isMember(lobbyId, bUser.id);
    if (!aOk || !bOk) return res.status(400).json({ error: "Captains must be members of the lobby" });

    // Ustaw teamy kapitanom
    await pool.query(
        "UPDATE lobby_members SET team='A' WHERE lobby_id=$1 AND user_id=$2",
        [lobbyId, aUser.id]
    );

    await pool.query(
        "UPDATE lobby_members SET team='B' WHERE lobby_id=$1 AND user_id=$2",
        [lobbyId, bUser.id]
    );

    // Reset i start veto
    await pool.query("DELETE FROM veto_actions WHERE lobby_id=$1", [lobbyId]);
    await pool.query("DELETE FROM lobby_veto WHERE lobby_id=$1", [lobbyId]);

    await pool.query(
        `INSERT INTO lobby_veto (lobby_id, format, team_a_captain_id, team_b_captain_id, current_turn, status)
     VALUES ($1, 'BO1', $2, $3, 'A', 'RUNNING')`,
        [lobbyId, aUser.id, bUser.id]
    );

    res.json({ ok: true, teamACaptainId: aUser.id, teamBCaptainId: bUser.id, currentTurn: "A" });
});


/**
 * START VETO (BO1)
 * body: { teamACaptainId, teamBCaptainId }
 */
router.post("/:code/veto/start", auth, async (req, res) => {
    const { code } = req.params;

    const schema = z.object({
        teamACaptainId: z.number().int(),
        teamBCaptainId: z.number().int(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid data" });

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });

    // tylko owner może startować veto (na MVP)
    if (lobby.owner_id !== req.userId) return res.status(403).json({ error: "Only owner can start veto" });

    const lobbyId = lobby.id;
    const { teamACaptainId, teamBCaptainId } = parsed.data;

    // kapitan musi być członkiem lobby
    const aOk = await isMember(lobbyId, teamACaptainId);
    const bOk = await isMember(lobbyId, teamBCaptainId);
    if (!aOk || !bOk) return res.status(400).json({ error: "Captains must be members of the lobby" });

    // tworzymy (lub resetujemy) veto
    await pool.query("DELETE FROM veto_actions WHERE lobby_id=$1", [lobbyId]);
    await pool.query("DELETE FROM lobby_veto WHERE lobby_id=$1", [lobbyId]);

    await pool.query(
        `INSERT INTO lobby_veto (lobby_id, format, team_a_captain_id, team_b_captain_id, current_turn, status)
     VALUES ($1, 'BO1', $2, $3, 'A', 'RUNNING')`,
        [lobbyId, teamACaptainId, teamBCaptainId]
    );

    res.json({ ok: true, currentTurn: "A" });
});

/**
 * BAN MAP
 * body: { mapId }
 */
router.post("/:code/veto/ban", auth, async (req, res) => {
    const { code } = req.params;

    const schema = z.object({ mapId: z.number().int() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid data" });

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });

    const lobbyId = lobby.id;

    // sprawdź veto
    const vetoRes = await pool.query(
        "SELECT * FROM lobby_veto WHERE lobby_id=$1",
        [lobbyId]
    );
    const veto = vetoRes.rows[0];
    if (!veto) return res.status(409).json({ error: "Veto not started" });
    if (veto.status !== "RUNNING") return res.status(409).json({ error: "Veto already finished" });

    // kto jest kapitanem w tej turze?
    const currentTeam = veto.current_turn; // 'A' lub 'B'
    const captainId = currentTeam === "A" ? veto.team_a_captain_id : veto.team_b_captain_id;
    if (req.userId !== captainId) return res.status(403).json({ error: "Not your turn" });

    const mapId = parsed.data.mapId;

    // czy mapa istnieje i aktywna?
    const mapRes = await pool.query("SELECT id FROM maps WHERE id=$1 AND active=true", [mapId]);
    if (mapRes.rowCount === 0) return res.status(404).json({ error: "Map not found" });

    // czy już zbanowana?
    const bannedRes = await pool.query(
        "SELECT 1 FROM veto_actions WHERE lobby_id=$1 AND map_id=$2",
        [lobbyId, mapId]
    );
    if (bannedRes.rowCount > 0) return res.status(409).json({ error: "Map already banned" });

    // zapis bana
    await pool.query(
        `INSERT INTO veto_actions (lobby_id, user_id, team, action, map_id)
     VALUES ($1, $2, $3, 'BAN', $4)`,
        [lobbyId, req.userId, currentTeam, mapId]
    );

    // policz ile map zostało (aktywnych - zbanowanych)
    const leftRes = await pool.query(
        `
    SELECT COUNT(*)::int AS left
    FROM maps m
    WHERE m.active=true
      AND NOT EXISTS (
        SELECT 1 FROM veto_actions va
        WHERE va.lobby_id=$1 AND va.map_id=m.id
      )
    `,
        [lobbyId]
    );

    const left = leftRes.rows[0].left;

    // jeśli została 1 mapa -> koniec veto (decider)
    if (left === 1) {
        const deciderRes = await pool.query(
            `
      SELECT m.id
      FROM maps m
      WHERE m.active=true
        AND NOT EXISTS (
          SELECT 1 FROM veto_actions va
          WHERE va.lobby_id=$1 AND va.map_id=m.id
        )
      LIMIT 1
      `,
            [lobbyId]
        );

        const deciderMapId = deciderRes.rows[0].id;

        await pool.query(
            "UPDATE lobby_veto SET status='DONE', decider_map_id=$2 WHERE lobby_id=$1",
            [lobbyId, deciderMapId]
        );

        return res.json({ ok: true, done: true, deciderMapId });
    }

    // zmień turę A<->B
    const nextTurn = currentTeam === "A" ? "B" : "A";
    await pool.query(
        "UPDATE lobby_veto SET current_turn=$2 WHERE lobby_id=$1",
        [lobbyId, nextTurn]
    );

    res.json({ ok: true, done: false, nextTurn });
});

/**
 * GET VETO STATE
 */
router.get("/:code/veto", auth, async (req, res) => {
    const { code } = req.params;

    const lobby = await getLobbyByCode(code);
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });

    const lobbyId = lobby.id;

    const vetoRes = await pool.query("SELECT * FROM lobby_veto WHERE lobby_id=$1", [lobbyId]);
    const veto = vetoRes.rows[0] || null;

    const bannedRes = await pool.query(
        `
    SELECT va.id, va.team, va.action, va.created_at, m.id as map_id, m.key, m.name
    FROM veto_actions va
    JOIN maps m ON m.id = va.map_id
    WHERE va.lobby_id=$1
    ORDER BY va.created_at ASC
    `,
        [lobbyId]
    );

    const mapsLeftRes = await pool.query(
        `
    SELECT m.id, m.key, m.name
    FROM maps m
    WHERE m.active=true
      AND NOT EXISTS (
        SELECT 1 FROM veto_actions va
        WHERE va.lobby_id=$1 AND va.map_id=m.id
      )
    ORDER BY m.id ASC
    `,
        [lobbyId]
    );

    res.json({
        veto,
        banned: bannedRes.rows,
        left: mapsLeftRes.rows,
    });
});

export default router;
