import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";

function TeamCard({ title, members, teamLetter }) {
    return (
        <div className="bg-neutral-900 rounded-2xl p-4 shadow">
            <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">{title}</h3>
                <span
                    className={`text-xs px-2 py-1 rounded ${
                        teamLetter === "A"
                            ? "bg-sky-700/40 text-sky-200"
                            : "bg-emerald-700/40 text-emerald-200"
                    }`}
                >
          Team {teamLetter}
        </span>
            </div>

            <div className="space-y-2">
                {members.length === 0 && (
                    <div className="text-sm text-neutral-400">Brak graczy w teamie.</div>
                )}

                {members.map((m) => (
                    <div
                        key={m.id}
                        className="bg-neutral-800/70 rounded-xl px-3 py-2 flex items-center justify-between"
                    >
                        <span className="text-sm">{m.username}</span>
                        <span className="text-xs text-neutral-400">#{m.id}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function Modal({ open, title, children, onClose }) {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70" onClick={onClose} />
            <div className="relative w-full max-w-xl bg-neutral-900 rounded-2xl shadow-xl border border-neutral-800">
                <div className="flex items-center justify-between p-4 border-b border-neutral-800">
                    <h3 className="font-semibold">{title}</h3>
                    <button
                        onClick={onClose}
                        className="px-3 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-sm"
                    >
                        Zamknij
                    </button>
                </div>
                <div className="p-4">{children}</div>
            </div>
        </div>
    );
}

function DraftView({ draftState, meUserId, code, onAfterPick }) {
    if (!draftState) return null;

    const { draft, teams, available } = draftState;

    const myTurn =
        (draft.turn === "A" && draft?.captainA?.id === meUserId) ||
        (draft.turn === "B" && draft?.captainB?.id === meUserId);

    async function pick(userId) {
        await api(`/lobbies/${code}/draft/pick`, {
            method: "POST",
            body: { userId },
        });
        await onAfterPick();
    }

    return (
        <div className="bg-neutral-900 rounded-2xl p-4 shadow">
            <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">Draft (kapitanowie wybierają)</h3>

                <div className="text-xs text-neutral-400">
                    Tura: <b>Team {draft.turn}</b>{" "}
                    {myTurn ? (
                        <span className="text-emerald-300">— Twoja tura ✅</span>
                    ) : (
                        <span>— czekasz</span>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="bg-neutral-950/40 rounded-xl p-3 border border-neutral-800">
                    <div className="flex items-center justify-between mb-2">
                        <div className="font-semibold">
                            Team A {draft.turn === "A" ? <span className="text-sky-300">⬅️</span> : null}
                        </div>
                        <div className="text-xs text-neutral-400">
                            Kapitan: <b>{draft?.captainA?.username || "-"}</b>
                        </div>
                    </div>

                    <div className="space-y-2">
                        {(teams?.A || []).map((p) => (
                            <div key={p.id} className="bg-neutral-800/70 rounded-xl px-3 py-2 text-sm">
                                {p.username}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="bg-neutral-950/40 rounded-xl p-3 border border-neutral-800">
                    <div className="font-semibold mb-2 text-center">Dostępni gracze</div>

                    {available?.length === 0 ? (
                        <div className="text-sm text-neutral-400 text-center">
                            Brak graczy do wyboru.
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {available.map((p) => (
                                <div
                                    key={p.id}
                                    className="flex items-center justify-between bg-neutral-800/70 rounded-xl px-3 py-2"
                                >
                                    <span className="text-sm">{p.username}</span>
                                    {myTurn ? (
                                        <button
                                            onClick={() => pick(p.id)}
                                            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-sm"
                                        >
                                            Wybierz
                                        </button>
                                    ) : (
                                        <span className="text-xs text-neutral-500">Tylko kapitan</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="mt-3 text-xs text-neutral-400 text-center">
                        Wszyscy widzą draft, ale wybiera tylko kapitan w swojej turze.
                    </div>
                </div>

                <div className="bg-neutral-950/40 rounded-xl p-3 border border-neutral-800">
                    <div className="flex items-center justify-between mb-2">
                        <div className="text-xs text-neutral-400">
                            Kapitan: <b>{draft?.captainB?.username || "-"}</b>
                        </div>
                        <div className="font-semibold">
                            {draft.turn === "B" ? <span className="text-emerald-300">➡️</span> : null} Team B
                        </div>
                    </div>

                    <div className="space-y-2">
                        {(teams?.B || []).map((p) => (
                            <div
                                key={p.id}
                                className="bg-neutral-800/70 rounded-xl px-3 py-2 text-sm text-right"
                            >
                                {p.username}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

function MapRow({ map, canBan, onBan }) {
    const mapKey = (map?.key || map?.name || "").toLowerCase().trim();
    const imgSrc = mapKey ? `/maps/${mapKey}.jpg` : "";

    return (
        <div className="flex items-center gap-3 bg-neutral-800/60 border border-neutral-800 rounded-2xl p-3">
            <div className="w-24 h-14 rounded-xl overflow-hidden bg-neutral-900 flex-shrink-0">
                {imgSrc ? (
                    <img
                        src={imgSrc}
                        alt={map?.name || map?.key || "map"}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                            e.currentTarget.style.display = "none";
                        }}
                    />
                ) : null}
                {/* placeholder jeśli obrazek nie istnieje */}
                <div className="w-full h-full bg-gradient-to-br from-neutral-700 to-neutral-900" />
            </div>

            <div className="flex-1">
                <div className="font-semibold">{map?.name || map?.key}</div>
                <div className="text-xs text-neutral-400">{mapKey || "-"}</div>
            </div>

            <button
                onClick={() => onBan(map.id)}
                disabled={!canBan}
                className={`px-4 py-2 rounded-xl text-sm font-semibold ${
                    canBan
                        ? "bg-red-600 hover:bg-red-500"
                        : "bg-neutral-700/40 text-neutral-400 cursor-not-allowed"
                }`}
            >
                Banuj
            </button>
        </div>
    );
}

export default function Lobby() {
    const { code } = useParams();

    const [lobby, setLobby] = useState(null);
    const [members, setMembers] = useState([]);
    const [veto, setVeto] = useState(null);

    const [teamA, setTeamA] = useState("");
    const [teamB, setTeamB] = useState("");

    const [connectCmd, setConnectCmd] = useState("");
    const [error, setError] = useState("");

    const [showResultModal, setShowResultModal] = useState(false);

    // DRAFT
    const [draftState, setDraftState] = useState(null);
    const draftPollingRef = useRef(null);

    const [meUserId, setMeUserId] = useState(null);

    const pollingRef = useRef(null);

    // auto-start match po veto DONE (tylko raz)
    const autoStartRef = useRef(false);

    const vetoObj = useMemo(() => veto?.veto || null, [veto]);
    const mapsLeft = useMemo(() => veto?.left || [], [veto]);
    const mapsBanned = useMemo(() => veto?.banned || [], [veto]);

    const vetoStatus = vetoObj?.status || "NOT_STARTED";
    const nextTurn = vetoObj?.current_turn || "-";
    const vetoDone = vetoStatus === "DONE";

    const teamAMembers = useMemo(() => members.filter((m) => m.team === "A"), [members]);
    const teamBMembers = useMemo(() => members.filter((m) => m.team === "B"), [members]);
    const hasTeamsSet = teamAMembers.length > 0 && teamBMembers.length > 0;

    const selectedMap = useMemo(() => {
        const id = vetoObj?.decider_map_id;
        if (id) {
            const all = [...mapsLeft, ...mapsBanned];
            return all.find((m) => Number(m.id) === Number(id)) || null;
        }
        if (vetoDone && mapsLeft.length === 1) return mapsLeft[0];
        return null;
    }, [vetoObj, mapsLeft, mapsBanned, vetoDone]);

    // kto może banować (kapitan w swojej turze)
    const canBan = useMemo(() => {
        if (!vetoObj) return false;
        if (vetoStatus !== "RUNNING") return false;
        if (!meUserId) return false;

        const capA = vetoObj.team_a_captain_id;
        const capB = vetoObj.team_b_captain_id;

        if (nextTurn === "A") return Number(capA) === Number(meUserId);
        if (nextTurn === "B") return Number(capB) === Number(meUserId);
        return false;
    }, [vetoObj, vetoStatus, meUserId, nextTurn]);

    async function loadMe() {
        try {
            const data = await api("/users/me");
            setMeUserId(data?.user?.id ?? null);
        } catch {
            setMeUserId(null);
        }
    }

    async function loadDraft() {
        try {
            const d = await api(`/lobbies/${code}/draft`);
            setDraftState(d);
        } catch {
            setDraftState(null);
        }
    }

    async function refresh() {
        setError("");
        try {
            const data = await api(`/lobbies/${code}`);
            setLobby(data.lobby);
            if (data.lobby?.connect_cmd) setConnectCmd(data.lobby.connect_cmd);
            setMembers(data.members || []);

            if ((data.members || []).length > 0) {
                setTeamA((prev) => prev || data.members?.[0]?.username || "");
                setTeamB((prev) => prev || data.members?.[1]?.username || "");
            }

            try {
                const v = await api(`/lobbies/${code}/veto`);
                setVeto(v);
            } catch {
                setVeto(null);
            }
        } catch (e) {
            setError(e.message);
        }
    }

    // Auto-refresh veto: RUNNING -> polling co 1s (żeby było "jak Faceit")
    useEffect(() => {
        if (pollingRef.current) {
            clearInterval(pollingRef.current);
            pollingRef.current = null;
        }

        if (vetoStatus === "RUNNING") {
            pollingRef.current = setInterval(() => {
                refresh();
            }, 1000);
        }

        return () => {
            if (pollingRef.current) {
                clearInterval(pollingRef.current);
                pollingRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vetoStatus, code]);

    // Auto-refresh draft co 2s (zostawiamy)
    useEffect(() => {
        if (draftPollingRef.current) {
            clearInterval(draftPollingRef.current);
            draftPollingRef.current = null;
        }

        loadDraft();

        draftPollingRef.current = setInterval(() => {
            loadDraft();
        }, 2000);

        return () => {
            if (draftPollingRef.current) {
                clearInterval(draftPollingRef.current);
                draftPollingRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [code]);

    // Pierwsze pobranie
    useEffect(() => {
        loadMe();
        refresh();
        // eslint-disable-next-line
    }, [code]);

    // Po DONE: pokaz modal i auto-start match (tylko raz)
    useEffect(() => {
        if (!vetoDone) return;

        setShowResultModal(true);

        // auto start match tylko raz i tylko jeśli nie mamy connecta
        if (!autoStartRef.current && !connectCmd) {
            autoStartRef.current = true;
            // odpal mecz automatycznie
            startMatch(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vetoDone]);

    async function setupTeams() {
        setError("");
        try {
            await api(`/lobbies/${code}/setup`, {
                method: "POST",
                body: {
                    teamACaptainUsername: teamA,
                    teamBCaptainUsername: teamB,
                },
            });
            await refresh();
        } catch (e) {
            setError(e.message);
        }
    }

    async function startVeto() {
        setError("");
        try {
            await api(`/lobbies/${code}/veto/start`, { method: "POST" });
            await refresh();
        } catch (e) {
            setError(e.message);
        }
    }

    async function banMap(mapId) {
        setError("");
        try {
            await api(`/lobbies/${code}/veto/ban`, {
                method: "POST",
                body: { mapId },
            });
            await refresh(); // natychmiast po kliknięciu
        } catch (e) {
            setError(e.message);
        }
    }

    async function startMatch(silent = false) {
        if (!silent) setError("");
        setConnectCmd("");
        try {
            const res = await api(`/lobbies/${code}/start-match`, { method: "POST" });
            setConnectCmd(res.connect || "");
            await refresh();
            setShowResultModal(true);
        } catch (e) {
            if (!silent) setError(e.message);
            else setError(e.message); // i tak pokaż błąd, bo to krytyczne
        }
    }

    async function copy(text) {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            const ta = document.createElement("textarea");
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
        }
    }

    async function afterDraftPick() {
        await loadDraft();
        await refresh();
    }

    if (!lobby) {
        return <div className="p-6 text-neutral-200">Ładowanie...</div>;
    }

    return (
        <div className="min-h-[calc(100vh-120px)]">
            <div className="max-w-6xl mx-auto p-4">
                {/* TOP BAR */}
                <div className="bg-neutral-900 rounded-2xl p-4 mb-6 flex items-center justify-between shadow">
                    <div>
                        <div className="text-xs text-neutral-400">Lobby</div>
                        <div className="text-xl font-bold">{lobby.code}</div>
                        <div className="text-xs text-neutral-500 mt-1">
                            Status lobby: <b>{lobby.status}</b>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={refresh}
                            className="px-4 py-2 rounded bg-neutral-800 hover:bg-neutral-700"
                        >
                            Odśwież
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="mb-6 text-sm text-red-200 bg-red-950/40 border border-red-900 rounded-2xl p-4">
                        {error}
                    </div>
                )}

                {/* GRID */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* LEFT */}
                    <div className="lg:sticky lg:top-4 self-start">
                        <TeamCard title="Drużyna A" members={teamAMembers} teamLetter="A" />
                    </div>

                    {/* CENTER */}
                    <div className="space-y-6">
                        {/* DRAFT */}
                        {draftState && (
                            <DraftView
                                draftState={draftState}
                                meUserId={meUserId}
                                code={code}
                                onAfterPick={afterDraftPick}
                            />
                        )}

                        {/* Panel meczu (legacy rzeczy zostawione, ale docelowo wyłączymy) */}
                        <div className="bg-neutral-900 rounded-2xl p-4 shadow">
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-semibold">Panel meczu</h3>
                                <div className="text-xs text-neutral-400">
                                    Veto: <b>{vetoStatus}</b> | Tura: <b>{nextTurn}</b>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                                <input
                                    className="px-3 py-2 rounded-xl bg-neutral-800"
                                    placeholder="Kapitan A (username)"
                                    value={teamA}
                                    onChange={(e) => setTeamA(e.target.value)}
                                />
                                <input
                                    className="px-3 py-2 rounded-xl bg-neutral-800"
                                    placeholder="Kapitan B (username)"
                                    value={teamB}
                                    onChange={(e) => setTeamB(e.target.value)}
                                />
                                <button
                                    onClick={setupTeams}
                                    className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500"
                                >
                                    Ustaw teamy
                                </button>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <button
                                    onClick={startVeto}
                                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500"
                                >
                                    Start Veto
                                </button>

                                {/* Start Match zostaje awaryjnie, ale docelowo niepotrzebny */}
                                <button
                                    onClick={() => startMatch(false)}
                                    className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700"
                                    title="Awaryjne: ręczne odpalenie"
                                >
                                    Start Match (awaryjnie)
                                </button>
                            </div>

                            {!hasTeamsSet && (
                                <div className="mt-3 text-xs text-neutral-400">
                                    Najpierw kliknij <b>Ustaw teamy</b>, żeby gracze mieli A/B.
                                </div>
                            )}

                            {draftState && (
                                <div className="mt-3 text-xs text-neutral-400">
                                    Draft jest aktywny — docelowo wywalimy ręczne <b>Ustaw teamy</b>.
                                </div>
                            )}
                        </div>

                        {/* CONNECT (środek) */}
                        <div className="bg-neutral-900 rounded-2xl p-4 shadow">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="font-semibold">Wejście na serwer</h3>
                                <button
                                    onClick={() => copy(connectCmd)}
                                    disabled={!connectCmd}
                                    className={`px-3 py-1 rounded-xl text-sm ${
                                        connectCmd
                                            ? "bg-neutral-800 hover:bg-neutral-700"
                                            : "bg-neutral-800/40 text-neutral-500 cursor-not-allowed"
                                    }`}
                                >
                                    Kopiuj
                                </button>
                            </div>

                            {connectCmd ? (
                                <div className="bg-neutral-800/70 rounded-xl p-3 text-sm break-all">
                                    {connectCmd}
                                </div>
                            ) : (
                                <div className="text-sm text-neutral-400">
                                    Connect pojawi się automatycznie po zakończeniu veto ✅
                                </div>
                            )}
                        </div>

                        {/* VETO FACEIT-LIKE: lista map jedna pod drugą */}
                        <div className="bg-neutral-900 rounded-2xl p-4 shadow">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="font-semibold">Veto</h3>
                                <div className="text-xs text-neutral-400">
                                    {vetoObj ? (
                                        <>
                                            Status: <b>{vetoStatus}</b> | Tura: <b>{nextTurn}</b>
                                        </>
                                    ) : (
                                        "Nie rozpoczęte"
                                    )}
                                </div>
                            </div>

                            {!vetoObj && (
                                <div className="text-sm text-neutral-400">
                                    Kliknij <b>Start Veto</b>, żeby rozpocząć banowanie map.
                                </div>
                            )}

                            {vetoObj && vetoDone && (
                                <div className="text-sm text-emerald-300">
                                    Veto zakończone ✅ Za chwilę pokaże się modal z mapą i connectem.
                                </div>
                            )}

                            {vetoObj && !vetoDone && (
                                <>
                                    <div className="text-xs text-neutral-400 mb-3">
                                        {canBan ? (
                                            <span className="text-emerald-300">
                        Masz turę — możesz banować ✅
                      </span>
                                        ) : (
                                            <span>
                        Wszyscy widzą veto, ale banować może tylko kapitan w swojej turze.
                      </span>
                                        )}
                                    </div>

                                    {mapsBanned.length > 0 && (
                                        <div className="text-xs text-neutral-400 mb-3">
                                            Zbanowane: {mapsBanned.map((m) => m.name || m.key).join(", ")}
                                        </div>
                                    )}

                                    <div className="space-y-3">
                                        {mapsLeft.map((m) => (
                                            <MapRow key={m.id} map={m} canBan={canBan} onBan={banMap} />
                                        ))}
                                    </div>

                                    <div className="mt-3 text-xs text-neutral-400">
                                        Odświeżanie veto działa automatycznie (co 1s) — nie musisz klikać Odśwież.
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                    {/* RIGHT */}
                    <div className="lg:sticky lg:top-4 self-start">
                        <TeamCard title="Drużyna B" members={teamBMembers} teamLetter="B" />
                    </div>
                </div>
            </div>

            {/* MODAL po DONE: wybrana mapa + connect */}
            <Modal
                open={showResultModal && vetoDone}
                title="Mecz gotowy"
                onClose={() => setShowResultModal(false)}
            >
                <div className="space-y-4">
                    <div className="bg-neutral-800/70 rounded-xl p-4">
                        <div className="text-xs text-neutral-400 mb-1">Wybrana mapa</div>

                        <div className="flex items-center gap-3">
                            <div className="w-28 h-16 rounded-xl overflow-hidden bg-neutral-900 flex-shrink-0">
                                <div className="w-full h-full bg-gradient-to-br from-neutral-700 to-neutral-900" />
                            </div>
                            <div>
                                <div className="text-lg font-semibold">
                                    {selectedMap?.name || selectedMap?.key || "Nie udało się odczytać mapy"}
                                </div>
                                <div className="text-xs text-neutral-400">
                                    Mecz odpala się automatycznie po zakończeniu veto.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="bg-neutral-800/70 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-2">
                            <div className="text-xs text-neutral-400">Wejście na serwer</div>
                            <button
                                onClick={() => copy(connectCmd)}
                                disabled={!connectCmd}
                                className={`px-3 py-1 rounded-xl text-sm ${
                                    connectCmd
                                        ? "bg-neutral-900 hover:bg-neutral-950"
                                        : "bg-neutral-900/40 text-neutral-500 cursor-not-allowed"
                                }`}
                            >
                                Kopiuj
                            </button>
                        </div>

                        {connectCmd ? (
                            <div className="text-sm break-all">{connectCmd}</div>
                        ) : (
                            <div className="text-sm text-neutral-400">
                                Generuję connect... (jeśli stoi, kliknij „Start Match (awaryjnie)” w panelu)
                            </div>
                        )}
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => setShowResultModal(false)}
                            className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700"
                        >
                            Zamknij
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
