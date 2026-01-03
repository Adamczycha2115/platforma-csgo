import { Rcon } from "rcon-client";
import dotenv from "dotenv";
dotenv.config();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sendOnce(commands) {
    const rcon = await Rcon.connect({
        host: process.env.GAME_IP,
        port: Number(process.env.GAME_PORT),
        password: process.env.RCON_PASSWORD,
    });

    try {
        for (const cmd of commands) {
            console.log("[RCON]", cmd);
            await rcon.send(cmd);
        }
    } finally {
        try { await rcon.end(); } catch {}
    }
}

export async function changelevelThenLoad({ mapKey, serverPassword, matchId }) {
    // 1) zmień mapę (to często zrywa RCON)
    await sendOnce([`changelevel ${mapKey}`]);

    // 2) poczekaj aż serwer wstanie po zmianie mapy
    await sleep(4000);

    // 3) ustaw hasło + odpal get5 na świeżym połączeniu
    await sendOnce([
        `get5_endmatch`,
        `sv_password "${serverPassword}"`,
        `get5_loadmatch addons/sourcemod/configs/get5/matches/${matchId}.json`,
        `hostname "${process.env.SERVER_HOSTNAME}"`,
    ]);
}
