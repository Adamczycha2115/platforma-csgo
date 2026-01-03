import { Router } from "express";
import { pool } from "../db.js";
import { auth } from "../middleware/auth.js";
import { uploadMatchJson } from "../bot/ftpUpload.js";
import { changelevelThenLoad } from "../bot/rconBot.js";

const router = Router();

function genPassword() {
    return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function toPlayersMap(arr) {
    // Get5: { "steamId64": "nick" }
    return Object.fromEntries(arr.map((p) => [p.steam_id, p.username]));
}

router.post("/:code/start-match", auth, async (req, res) => {
    try {
        const { code } = req.params;

        // 1) Lobby
        const lobbyRes = await pool.query(
            "SELECT id, owner_id, connect_cmd, match_id, match_map FROM lobbies WHERE code=$1",
            [code]
        );
        const lobby = lobbyRes.rows[0];
        if (!lobby) return res.status(404).json({ error: "Lobby not found" });

        // Tylko owner odpala (Twoja logika)
        if (lobby.owner_id !== req.userId) {
            return res.status(403).json({ error: "Only owner can start match" });
        }

        // ✅ Jeśli mecz już odpalony, nie odpalamy drugi raz — oddajemy to co jest w DB
        if (lobby.connect_cmd && lobby.match_id && lobby.match_map) {
            return res.json({
                ok: true,
                map: lobby.match_map,
                connect: lobby.connect_cmd,
                matchId: lobby.match_id,
                alreadyStarted: true,
            });
        }

        // 2) Veto DONE -> decider map
        const vetoRes = await pool.query(
            "SELECT decider_map_id FROM lobby_veto WHERE lobby_id=$1 AND status='DONE'",
            [lobby.id]
        );
        const veto = vetoRes.rows[0];
        if (!veto) return res.status(409).json({ error: "Veto not finished" });

        const mapRes = await pool.query("SELECT key FROM maps WHERE id=$1", [
            veto.decider_map_id,
        ]);
        const mapKey = mapRes.rows[0]?.key;
        if (!mapKey) return res.status(500).json({ error: "Map not found in DB" });

        // 3) Players from lobby (Team A/B) + steam_id
        const playersRes = await pool.query(
            `
                SELECT u.username, u.steam_id, lm.team
                FROM lobby_members lm
                         JOIN users u ON u.id = lm.user_id
                WHERE lm.lobby_id = $1
                ORDER BY lm.joined_at ASC
            `,
            [lobby.id]
        );

        const teamAAll = playersRes.rows.filter((p) => p.team === "A");
        const teamBAll = playersRes.rows.filter((p) => p.team === "B");

        // 1v1 test: bierzemy tyle, ile się da równo (min z A i B), minimum 1
        const playersPerTeam = Math.min(teamAAll.length, teamBAll.length);

        if (playersPerTeam < 1) {
            return res
                .status(409)
                .json({ error: "Need at least 1 player in Team A and 1 in Team B" });
        }

        // Bierzemy pierwszych N z kolejności dołączenia (na test)
        const teamAUsed = teamAAll.slice(0, playersPerTeam);
        const teamBUsed = teamBAll.slice(0, playersPerTeam);

        // wszyscy muszą mieć steam_id
        for (const p of [...teamAUsed, ...teamBUsed]) {
            if (!p.steam_id) {
                return res
                    .status(409)
                    .json({ error: `User ${p.username} has no Steam linked` });
            }
        }

        // 4) Match file path (FTP)
        const matchId = `lobby_${code}_${Date.now()}`;
        const remoteMatchPath = `/csgo/addons/sourcemod/configs/get5/matches/${matchId}.json`;

        // 5) Build Get5 match config (test 1v1 / NxN)
        const matchConfig = {
            matchid: matchId,
            num_maps: 1,
            maplist: [mapKey],
            skip_veto: true,
            players_per_team: playersPerTeam,

            team1: {
                name: "Team A",
                players: toPlayersMap(teamAUsed),
            },

            team2: {
                name: "Team B",
                players: toPlayersMap(teamBUsed),
            },

            cvars: {
                mp_maxrounds: 24,
                mp_overtime_enable: 1,
                mp_overtime_maxrounds: 6,
                sv_cheats: 0,
            },
        };

        // 6) Upload JSON to server via FTP
        await uploadMatchJson({
            remotePath: remoteMatchPath,
            content: JSON.stringify(matchConfig, null, 2),
        });

        // 7) RCON: password + changelevel + loadmatch
        const serverPassword = genPassword();
        await changelevelThenLoad({ mapKey, serverPassword, matchId });

        const connectCmd = `connect ${process.env.GAME_IP}:${process.env.GAME_PORT}; password ${serverPassword}`;

        // ✅ 7.5) Zapisz connect do DB żeby KAŻDY user mógł go zobaczyć
        await pool.query(
            `
        UPDATE lobbies
        SET connect_cmd = $1,
            match_id = $2,
            match_map = $3
        WHERE id = $4
      `,
            [connectCmd, matchId, mapKey, lobby.id]
        );

        // 8) Response
        return res.json({
            ok: true,
            map: mapKey,
            playersPerTeam,
            connect: connectCmd,
            matchId,
        });
    } catch (err) {
        console.error("start-match error:", err);

        return res.status(500).json({
            error: "Internal Server Error",
            message: err?.message || String(err),
        });
    }
});

router.get("/:code/debug-players", auth, async (req, res) => {
    const { code } = req.params;

    const lobbyRes = await pool.query("SELECT id FROM lobbies WHERE code=$1", [code]);
    const lobby = lobbyRes.rows[0];
    if (!lobby) return res.status(404).json({ error: "Lobby not found" });

    const playersRes = await pool.query(
        `
            SELECT u.username, u.steam_id, lm.team
            FROM lobby_members lm
                     JOIN users u ON u.id = lm.user_id
            WHERE lm.lobby_id=$1
            ORDER BY lm.joined_at ASC
        `,
        [lobby.id]
    );

    res.json({ players: playersRes.rows });
});

export default router;
