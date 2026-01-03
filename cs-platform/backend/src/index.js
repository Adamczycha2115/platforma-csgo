import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import authRoutes from "./routes/auth.routes.js";
import lobbyRoutes from "./routes/lobby.routes.js";
import vetoRoutes from "./routes/veto.routes.js";
import usersRoutes from "./routes/users.routes.js";
import matchRoutes from "./routes/match.routes.js";



dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/lobbies", lobbyRoutes);
app.use("/api/lobbies", vetoRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/lobbies", matchRoutes);




app.listen(process.env.PORT || 4000, () => {
    console.log(`API running on http://localhost:${process.env.PORT || 4000}`);
});
