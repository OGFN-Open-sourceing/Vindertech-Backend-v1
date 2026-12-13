const express = require("express");
const app     = express.Router();
const crypto  = require("crypto");
const axios   = require("axios");
const User    = require("../model/user.js");
const log     = require("../structs/log.js");
const bcrypt  = require("bcrypt");

const config = JSON.parse(require("fs").readFileSync("./Config/config.json").toString());
const DISCORD_CLIENT_ID     = config.launcherDiscord?.clientId || "";
const DISCORD_CLIENT_SECRET = config.launcherDiscord?.clientSecret || "";
const DISCORD_REDIRECT_URI  = config.launcherDiscord?.redirectUri || "http://127.0.0.1:100/discord/callback";

const pendingSessions = new Map();

setInterval(() => {
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [key, val] of pendingSessions) {
        if (val.createdAt < cutoff) pendingSessions.delete(key);
    }
}, 5 * 60 * 1000);

app.get("/api/launcher/login", async (req, res) => {
    const { email, password } = req.query;

    log.debug(`[LAUNCHER] /api/launcher/login — email: ${email}`);

    if (!email)    { log.debug("[LAUNCHER] 400 — missing email"); return res.status(400).send("The email was not entered."); }
    if (!password) { log.debug("[LAUNCHER] 400 — missing password"); return res.status(400).send("The password was not entered."); }

    try {
        const user = await User.findOne({ email });
        if (!user) {
            log.debug(`[LAUNCHER] 404 — no user found for email: ${email}`);
            return res.status(404).send("User not found.");
        }

        const match = await bcrypt.compare(password, user.password);
        if (match) {
            log.debug(`[LAUNCHER] 200 — login OK for ${email} (username: ${user.username})`);
            return res.status(200).send(user.username);
        }
        log.debug(`[LAUNCHER] 400 — wrong password for ${email}`);
        return res.status(400).send("Error!");
    } catch (err) {
        log.error("[LAUNCHER] 500 — Launcher Api Error:", err);
        return res.status(500).send("Error encountered, check the console.");
    }
});

app.get("/api/launcher/login-start", (req, res) => {
    const state = crypto.randomBytes(16).toString("hex");

    pendingSessions.set(state, {
        status:    "pending",
        createdAt: Date.now(),
    });

    const authUrl =
        `https://discord.com/oauth2/authorize` +
        `?client_id=${DISCORD_CLIENT_ID}` +
        `&redirect_uri=${encodeURIComponent(DISCORD_REDIRECT_URI)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent("identify email")}` +
        `&state=${state}`;

    log.backend(`[LAUNCHER] 200 — login-start: new session created, state: ${state}`);
    res.json({ state, auth_url: authUrl });
});

app.get("/discord/callback", async (req, res) => {
    const { code, state } = req.query;

    log.debug(`[LAUNCHER] /callback hit — code: ${code ? "present" : "missing"}, state: ${state}`);

    if (!code || !state) {
        log.error(`[LAUNCHER] 400 — /callback missing code or state. state=${state}`);
        return res.send(buildErrorPage("Invalid login request. Missing required parameters."));
    }

    if (!pendingSessions.has(state)) {
        log.error(`[LAUNCHER] 400 — /callback invalid or expired state token. state=${state}`);
        return res.send(buildErrorPage("Login session expired. Please try again."));
    }

    try {
        const tokenBody = new URLSearchParams({
            client_id:     DISCORD_CLIENT_ID,
            client_secret: DISCORD_CLIENT_SECRET,
            grant_type:    "authorization_code",
            code,
            redirect_uri:  DISCORD_REDIRECT_URI,
        });

        log.debug(`[LAUNCHER] /callback token exchange — client_id: ${DISCORD_CLIENT_ID}, redirect_uri: ${DISCORD_REDIRECT_URI}, code length: ${code.length}`);

        const tokenRes = await axios.post(
            "https://discord.com/api/oauth2/token",
            tokenBody,
            { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        log.debug(`[LAUNCHER] /callback token exchange response status: ${tokenRes.status}`);
        const accessToken = tokenRes.data.access_token;

        const profileRes = await axios.get("https://discord.com/api/users/@me", {
            headers: { Authorization: `Bearer ${accessToken}` },
        });

        const { id: discordId, username, email: discordEmail } = profileRes.data;
        log.backend(`[LAUNCHER] Discord profile resolved — ${username} (${discordId}) email: ${discordEmail || "none"}`);

        let user = await User.findOne({ discord_id: discordId }).select("+password");
        log.debug(`[LAUNCHER] DB lookup by discord_id (${discordId}): ${user ? "found" : "not found"}`);

        if (!user && discordEmail) {
            user = await User.findOne({ email: discordEmail }).select("+password");
            log.debug(`[LAUNCHER] DB lookup by email (${discordEmail}): ${user ? "found" : "not found"}`);
            if (user) {
                user.discord_id = discordId;
                await user.save();
                log.backend(`[LAUNCHER] Backfilled discord_id for ${user.email}`);
            }
        }

        if (!user) {
            log.backend(`[LAUNCHER] 403 — no account for Discord user ${username} (${discordId})`);
            pendingSessions.set(state, {
                status:    "error",
                error:     "not_registered",
                createdAt: Date.now(),
            });
            return res.send(buildErrorPage("Your Discord account is not registered. Please contact an administrator."));
        }

        log.backend(`[LAUNCHER] 200 — user found: ${user.email} (username: ${user.username || username}), password hash present: ${!!user.password}`);

        pendingSessions.set(state, {
            status:      "complete",
            email:       user.email,
            username:    user.username || username,
            password:    user.password,
            discord_id:  discordId,
            accessToken,
            createdAt:   Date.now(),
        });

        log.backend(`[LAUNCHER] Session marked complete — state: ${state}, user: ${user.email}`);
        return res.send(buildSuccessPage());
    } catch (err) {
        const discordBody = err.response?.data ? JSON.stringify(err.response.data) : "(no response body)";
        const status = err.response?.status ?? "N/A";
        log.error(`[LAUNCHER] /callback OAuth2 error — HTTP ${status}: ${err.message} | Discord says: ${discordBody}`);
        pendingSessions.set(state, {
            ...pendingSessions.get(state),
            status: "error",
            error:  err.message,
        });
        return res.send(buildErrorPage(`Login failed: ${err.message}`));
    }
});

app.get("/api/launcher/session-status", (req, res) => {
    const { state } = req.query;

    if (!state || !pendingSessions.has(state)) {
        log.debug(`[LAUNCHER] session-status 400 — invalid or expired state: ${state}`);
        return res.status(400).json({ status: "error", error: "Invalid or expired state token" });
    }

    const session = pendingSessions.get(state);
    log.debug(`[LAUNCHER] session-status poll — state: ${state}, status: ${session.status}`);

    if (session.status === "pending") {
        return res.json({ status: "pending" });
    }

    pendingSessions.delete(state);

    if (session.status === "error") {
        log.debug(`[LAUNCHER] session-status 200 (error payload) — state: ${state}, error: ${session.error}`);
        return res.json({ status: "error", error: session.error });
    }

    log.backend(`[LAUNCHER] session-status 200 complete — state: ${state}, user: ${session.email}`);
    return res.json({
        status:       "complete",
        email:        session.email,
        username:     session.username,
        password:     session.password,
        discord_id:   session.discord_id,
        access_token: session.accessToken,
    });
});

app.get("/api/get-user-creds", async (req, res) => {
    const authHeader = req.headers["authorization"] || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) {
        log.debug("[LAUNCHER] /api/get-user-creds 401 — missing Bearer token");
        return res.status(401).json({ error: "Missing Bearer token" });
    }

    log.debug("[LAUNCHER] /api/get-user-creds — verifying Discord Bearer token");

    let discordProfile;
    try {
        const profileRes = await axios.get("https://discord.com/api/users/@me", {
            headers: { Authorization: `Bearer ${token}` },
        });
        discordProfile = profileRes.data;
    } catch {
        log.debug("[LAUNCHER] /api/get-user-creds 401 — Discord token invalid or expired");
        return res.status(401).json({ error: "Invalid or expired Discord token" });
    }

    const { id: discordId, username, email: discordEmail } = discordProfile;
    log.debug(`[LAUNCHER] /api/get-user-creds — Discord profile: ${username} (${discordId})`);

    try {
        let user = await User.findOne({ discord_id: discordId });

        if (!user && discordEmail) {
            user = await User.findOne({ email: discordEmail });
            if (user) { user.discord_id = discordId; await user.save(); }
        }

        if (!user) {
            log.debug(`[LAUNCHER] /api/get-user-creds 403 — no account for discord_id: ${discordId}`);
            return res.status(403).json({ error: "Not registered", message: "No account linked to your Discord." });
        }

        log.backend(`[LAUNCHER] /api/get-user-creds 200 — returning creds for ${user.email}`);
        return res.json({ email: user.email, username: user.username || username, discord_id: discordId });
    } catch (err) {
        log.error(`[LAUNCHER] /api/get-user-creds 500 — DB error: ${err.message}`);
        return res.status(500).json({ error: "Internal server error" });
    }
});

function buildSuccessPage() {
    return `<!DOCTYPE html>
<html>
  <head>
    <title>Login Successful</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: Arial, sans-serif;
        display: flex; justify-content: center; align-items: center;
        height: 100vh;
        background: url("https://cdn2.unrealengine.com/Fortnite%2Fblog%2Ffortnitemares-update-1-8-patch-notes%2FPVE_Gameplay_EN-1920x1080-b2ca6d7752cea63d739217de8eebb67fefb2efe6.jpg") no-repeat center center fixed;
        background-size: cover; color: white; text-align: center;
      }
      .card {
        background: rgba(0,0,0,0.55); padding: 40px 50px;
        border-radius: 14px; box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        backdrop-filter: blur(6px);
      }
      h1 { font-size: 26px; margin-bottom: 10px; }
      p  { font-size: 15px; opacity: 0.8; }
      .tick {
        width: 56px; height: 56px; background: #5865F2; border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        margin: 0 auto 20px; font-size: 28px;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="tick">✓</div>
      <h1>Login Successful</h1>
      <p>You can now close this tab and return to the launcher.</p>
    </div>
  </body>
</html>`;
}

function buildErrorPage(message) {
    return `<!DOCTYPE html>
<html>
  <head>
    <title>Login Failed</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: Arial, sans-serif;
        display: flex; justify-content: center; align-items: center;
        height: 100vh;
        background: #1a1a2e; color: white; text-align: center;
      }
      .card {
        background: rgba(255,255,255,0.05); padding: 40px 50px;
        border-radius: 14px; box-shadow: 0 8px 32px rgba(0,0,0,0.4);
      }
      h1 { font-size: 24px; margin-bottom: 10px; color: #ff4d4d; }
      p  { font-size: 15px; opacity: 0.75; }
      .icon { font-size: 40px; margin-bottom: 16px; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="icon">✗</div>
      <h1>Login Failed</h1>
      <p>${message}</p>
    </div>
  </body>
</html>`;
}

module.exports = app;