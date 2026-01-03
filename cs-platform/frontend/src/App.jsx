import React, { useEffect, useState } from "react";
import { Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import { api, clearToken, getToken } from "./api";

import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import Lobbies from "./pages/Lobbies.jsx";
import Lobby from "./pages/Lobby.jsx";
import LinkSteam from "./pages/LinkSteam.jsx";

function Layout({ user, onLogout, children }) {
    return (
        <div className="min-h-screen bg-neutral-950 text-neutral-100">
            <div className="max-w-5xl mx-auto p-4">
                <div className="flex items-center justify-between mb-6">
                    <Link to="/lobbies" className="text-xl font-semibold">CS Platform</Link>
                    <div className="flex items-center gap-3">
                        {user ? (
                            <>
                <span className="text-sm text-neutral-300">
                  {user.username} {user.steam_id ? "✅Steam" : "⚠️Steam"}
                </span>
                                <Link className="text-sm underline" to="/link-steam">Podłącz Steam</Link>
                                <button
                                    onClick={onLogout}
                                    className="px-3 py-1 rounded bg-neutral-800 hover:bg-neutral-700"
                                >
                                    Wyloguj
                                </button>
                            </>
                        ) : (
                            <>
                                <Link className="text-sm underline" to="/login">Logowanie</Link>
                                <Link className="text-sm underline" to="/register">Rejestracja</Link>
                            </>
                        )}
                    </div>
                </div>

                {children}
            </div>
        </div>
    );
}

export default function App() {
    const [user, setUser] = useState(null);
    const nav = useNavigate();

    async function loadMe() {
        const token = getToken();
        if (!token) return setUser(null);
        try {
            const data = await api("/users/me");
            setUser(data.user);
        } catch {
            clearToken();
            setUser(null);
        }
    }

    useEffect(() => { loadMe(); }, []);

    const authed = !!user;

    return (
        <Layout
            user={user}
            onLogout={() => {
                clearToken();
                setUser(null);
                nav("/login");
            }}
        >
            <Routes>
                <Route path="/" element={authed ? <Navigate to="/lobbies" /> : <Navigate to="/login" />} />
                <Route path="/login" element={<Login onLogin={loadMe} />} />
                <Route path="/register" element={<Register onRegister={() => nav("/login")} />} />
                <Route path="/link-steam" element={authed ? <LinkSteam onDone={loadMe} /> : <Navigate to="/login" />} />
                <Route path="/lobbies" element={authed ? <Lobbies /> : <Navigate to="/login" />} />
                <Route path="/lobbies/:code" element={authed ? <Lobby /> : <Navigate to="/login" />} />
            </Routes>
        </Layout>
    );
}
