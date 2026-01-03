import React, { useState } from "react";
import { api, setToken } from "../api";
import { useNavigate } from "react-router-dom";

export default function Login({ onLogin }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [err, setErr] = useState("");
    const nav = useNavigate();

    async function submit(e) {
        e.preventDefault();
        setErr("");
        try {
            const data = await api("/auth/login", { method: "POST", body: { username, password } });
            setToken(data.token);
            await onLogin();
            nav("/lobbies");
        } catch (e) {
            setErr(e.message);
        }
    }

    return (
        <div className="max-w-md mx-auto bg-neutral-900 p-5 rounded-xl">
            <h1 className="text-lg font-semibold mb-4">Logowanie</h1>
            {err && <div className="mb-3 text-red-300 text-sm">{err}</div>}
            <form onSubmit={submit} className="space-y-3">
                <input className="w-full px-3 py-2 rounded bg-neutral-800"
                       placeholder="username" value={username} onChange={e=>setUsername(e.target.value)} />
                <input className="w-full px-3 py-2 rounded bg-neutral-800"
                       placeholder="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
                <button className="w-full px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500">
                    Zaloguj
                </button>
            </form>
        </div>
    );
}
