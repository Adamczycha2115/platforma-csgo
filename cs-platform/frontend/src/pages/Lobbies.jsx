import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

function LobbyCard({ lobby, onJoin }) {
    const players = lobby.players_count ?? 0;
    const status = lobby.status || "OPEN";

    return (
        <div className="bg-neutral-900 rounded-2xl p-4 border border-neutral-800 shadow">
            <div className="flex items-start justify-between">
                <div>
                    <div className="text-xs text-neutral-400">Lobby</div>
                    <div className="text-lg font-bold tracking-wide">{lobby.code}</div>
                </div>

                <span
                    className={`text-xs px-2 py-1 rounded ${
                        status === "OPEN"
                            ? "bg-emerald-700/30 text-emerald-200"
                            : "bg-neutral-800 text-neutral-300"
                    }`}
                >
          {status}
        </span>
            </div>

            <div className="mt-3 flex items-center justify-between">
                <div className="text-sm text-neutral-300">
                    Gracze: <b>{players}/10</b>
                </div>

                <button
                    onClick={() => onJoin(lobby.code)}
                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500"
                >
                    Dołącz
                </button>
            </div>
        </div>
    );
}

export default function Lobbies() {
    const navigate = useNavigate();

    const [lobbies, setLobbies] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    async function load() {
        setError("");
        setLoading(true);
        try {
            const res = await api("/lobbies");
            setLobbies(res.lobbies || []);
        } catch (e) {
            setError(e.message || "Błąd pobierania lobby");
        } finally {
            setLoading(false);
        }
    }

    async function createLobby() {
        setError("");
        try {
            const res = await api("/lobbies", { method: "POST" });
            const code = res?.lobby?.code;
            if (!code) throw new Error("Nie udało się utworzyć lobby");
            navigate(`/lobbies/${code}`);
        } catch (e) {
            setError(e.message || "Błąd tworzenia lobby");
        }
    }

    async function joinLobby(code) {
        setError("");
        try {
            await api(`/lobbies/${code}/join`, { method: "POST" });
            navigate(`/lobbies/${code}`);
        } catch (e) {
            setError(e.message || "Nie udało się dołączyć");
        }
    }

    useEffect(() => {
        load();
    }, []);

    return (
        <div>
            {/* Top bar */}
            <div className="bg-neutral-900 rounded-2xl p-4 mb-6 flex items-center justify-between border border-neutral-800 shadow">
                <div>
                    <div className="text-xs text-neutral-400">CS Platform</div>
                    <div className="text-xl font-bold">Publiczne lobby</div>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={load}
                        className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700"
                    >
                        Odśwież
                    </button>
                    <button
                        onClick={createLobby}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500"
                    >
                        Utwórz lobby
                    </button>
                </div>
            </div>

            {error && (
                <div className="mb-6 text-sm text-red-200 bg-red-950/40 border border-red-900 rounded-2xl p-4">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="text-neutral-300">Ładowanie...</div>
            ) : lobbies.length === 0 ? (
                <div className="text-neutral-400">
                    Brak lobby. Kliknij <b>Utwórz lobby</b>.
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {lobbies.map((l) => (
                        <LobbyCard key={l.id} lobby={l} onJoin={joinLobby} />
                    ))}
                </div>
            )}
        </div>
    );
}
