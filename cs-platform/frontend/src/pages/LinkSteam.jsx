import React, { useState } from "react";
import { api } from "../api";

export default function LinkSteam({ onDone }) {
    const [steamId64, setSteamId64] = useState("");
    const [msg, setMsg] = useState("");

    async function submit(e) {
        e.preventDefault();
        setMsg("");
        try {
            await api("/users/link-steam", { method: "POST", body: { steamId64 } });
            setMsg("✅ Podpięto SteamID.");
            onDone?.();
        } catch (e) {
            setMsg("❌ " + e.message);
        }
    }

    return (
        <div className="max-w-md mx-auto bg-neutral-900 p-5 rounded-xl">
            <h1 className="text-lg font-semibold mb-2">Podłącz SteamID64</h1>
            <p className="text-sm text-neutral-300 mb-4">
                Wklej 17 cyfr (SteamID64).
            </p>
            {msg && <div className="mb-3 text-sm">{msg}</div>}
            <form onSubmit={submit} className="space-y-3">
                <input className="w-full px-3 py-2 rounded bg-neutral-800"
                       placeholder="7656119xxxxxxxxxx" value={steamId64} onChange={e=>setSteamId64(e.target.value)} />
                <button className="w-full px-3 py-2 rounded bg-amber-600 hover:bg-amber-500">
                    Zapisz
                </button>
            </form>
        </div>
    );
}
