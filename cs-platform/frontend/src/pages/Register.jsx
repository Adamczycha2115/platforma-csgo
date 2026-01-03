import React, { useState } from "react";
import { api } from "../api";

export default function Register({ onRegister }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [err, setErr] = useState("");
    const [ok, setOk] = useState("");

    async function submit(e) {
        e.preventDefault();
        setErr(""); setOk("");
        try {
            await api("/auth/register", { method: "POST", body: { username, password } });
            setOk("Konto utworzone. Zaloguj się.");
            onRegister?.();
        } catch (e) {
            setErr(e.message);
        }
    }

    return (
        <div className="max-w-md mx-auto bg-neutral-900 p-5 rounded-xl">
            <h1 className="text-lg font-semibold mb-4">Rejestracja</h1>
            {err && <div className="mb-3 text-red-300 text-sm">{err}</div>}
            {ok && <div className="mb-3 text-emerald-300 text-sm">{ok}</div>}
            <form onSubmit={submit} className="space-y-3">
                <input className="w-full px-3 py-2 rounded bg-neutral-800"
                       placeholder="username" value={username} onChange={e=>setUsername(e.target.value)} />
                <input className="w-full px-3 py-2 rounded bg-neutral-800"
                       placeholder="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
                <button className="w-full px-3 py-2 rounded bg-sky-600 hover:bg-sky-500">
                    Zarejestruj
                </button>
            </form>
        </div>
    );
}
