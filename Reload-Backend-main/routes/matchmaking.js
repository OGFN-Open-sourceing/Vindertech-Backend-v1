const express = require("express");
const app = express.Router();
const config = require("../Config/config.json");
const functions = require("../structs/functions.js");
const log = require("../structs/log.js");
const MMCode = require("../model/mmcodes.js");
const { verifyToken } = require("../tokenManager/tokenVerify.js");
const qs = require("qs");
const error = require("../structs/error.js");

const gssmm = require("./gssmm.js");
let buildUniqueId = {};
const LEGACY_MM_MAX_BUILD = 2.5;

function isLegacyMatchmakingBuild(versionInfo) {
    return versionInfo?.build > 0 && versionInfo.build <= LEGACY_MM_MAX_BUILD;
}

function getServiceUrl() {
    const matchmakerIP = config.matchmakerIP;
    return matchmakerIP.includes("ws") || matchmakerIP.includes("wss") ? matchmakerIP : `ws://${matchmakerIP}`;
}

function normalizePlaylist(rawPlaylist) {
    if (typeof rawPlaylist !== "string") return "playlist_defaultsolo";

    const trimmed = rawPlaylist.trim();
    if (!trimmed) return "playlist_defaultsolo";

    const mapped = functions.PlaylistNames(trimmed);
    const normalizedMapped = typeof mapped === "string" ? mapped.toLowerCase() : "";

    if (normalizedMapped.startsWith("playlist_")) {
        return normalizedMapped;
    }

    const lowered = trimmed.toLowerCase();
    if (lowered.startsWith("playlist_")) return lowered;

    if (lowered === "comp_solo" || lowered === "playlist_comp_solo") return "playlist_showdownalt_solo";

    if (lowered === "solo") return "playlist_defaultsolo";
    if (lowered === "duo" || lowered === "duos") return "playlist_defaultduo";
    if (lowered === "squad" || lowered === "squads") return "playlist_defaultsquad";

    return `playlist_${lowered}`;
}

function getLegacyAwareMatchmakingData(req) {
    const parsedQuery = qs.parse(req.url.split("?")[1], { ignoreQueryPrefix: true });
    const versionInfo = functions.GetVersionInfo(req);

    const bucketId = parsedQuery.bucketId;
    const bucketParts = typeof bucketId === "string" ? bucketId.split(":") : [];
    const isLegacyBuild = isLegacyMatchmakingBuild(versionInfo);

    let rawPlaylist = "";
    if (bucketParts.length >= 4) {
        rawPlaylist = bucketParts[3];
    } else if (bucketParts.length > 0) {
        rawPlaylist = bucketParts[bucketParts.length - 1];
    } else {
        rawPlaylist = parsedQuery.playlist || parsedQuery.Playlist || parsedQuery.playlistName || "";
    }

    const playlist = normalizePlaylist(rawPlaylist);
    const playerCustomKey = parsedQuery["player.option.customKey"];
    const tournamentId = String(parsedQuery["player.option.tournamentId"] || "");
    const tournamentWindowId = String(parsedQuery["player.option.windowId"] || "");
    const hasArenaTournamentContext = tournamentId.length > 0 || tournamentWindowId.length > 0;
    const isArenaPlaylist = playlist === "playlist_showdownalt_solo"
        || playlist.startsWith("playlist_showdown")
        || playlist.startsWith("playlist_showdowntournament");
    const buildIdFromBucket = bucketParts[0];
    const fallbackBuildId = versionInfo?.CL || "0";

    return {
        isLegacyBuild,
        playlist,
        playerCustomKey,
        isArenaEligible: isArenaPlaylist && hasArenaTournamentContext,
        rawBucketId: bucketId,
        buildUniqueId: buildIdFromBucket || fallbackBuildId || "0"
    };
}

async function handleTicketRequest(req, res) {
    log.debug(`Matchmaking ticket endpoint called: ${req.originalUrl}`);
    if (req.user.isServer == true) return res.status(403).end();
    if (req.user.matchmakingId == null) return res.status(400).end();

    const mmData = getLegacyAwareMatchmakingData(req);

    if (!mmData.isLegacyBuild && (typeof mmData.rawBucketId !== "string" || mmData.rawBucketId.split(":").length !== 4)) {
        return res.status(400).end();
    }

    const playlist = mmData.playlist;
    const gameServers = config.gameServerIP;
    let selectedServer = gameServers.find(server => server.split(":")[2]?.toLowerCase() === playlist.toLowerCase());
    if (!selectedServer) {
        selectedServer = gameServers.find(server => server.split(":")[2]?.toLowerCase() === "playlist_defaultsolo");
    }
    if (!selectedServer) {
        log.debug("No server found for playlist", playlist);
        return error.createError("errors.com.epicgames.common.matchmaking.playlist.not_found", `No server found for playlist ${playlist}`, [], 1013, "invalid_playlist", 404, res);
    }
    await global.kv.set(`playerPlaylist:${req.user.accountId}`, playlist);
    
        let gameServer;
            if (config.gssmm?.enabled) {
            gameServer = gssmm.getGameServer(playlist);
            log.debug(`[GSSMM] Using live server for playlist ${playlist}: ${gameServer.ip}:${gameServer.port}`);
        } else {
            const gameServers = config.gameServerIP;
            let selectedServer = gameServers.find(server => server.split(":")[2]?.toLowerCase() === playlist.toLowerCase());
            if (!selectedServer) {
                selectedServer = gameServers.find(server => server.split(":")[2]?.toLowerCase() === "playlist_defaultsolo");
            }
            if (!selectedServer) {
                log.debug("No server found for playlist", playlist);
                return error.createError("errors.com.epicgames.common.matchmaking.playlist.not_found", `No server found for playlist ${playlist}`, [], 1013, "invalid_playlist", 404, res);
            }
            const serverParts = selectedServer.split(":");
            gameServer = { ip: serverParts[0], port: serverParts[1] };
        }
        await global.kv.set(`playerPlaylist:${req.user.accountId}`, playlist);
    await global.kv.set(`playerArenaEligible:${req.user.accountId}`, mmData.isArenaEligible ? "1" : "0");
    if (typeof mmData.playerCustomKey == "string") {
        let codeDocument = await MMCode.findOne({ code_lower: mmData.playerCustomKey?.toLowerCase() });
        if (!codeDocument) {
            return error.createError("errors.com.epicgames.common.matchmaking.code.not_found", `The matchmaking code "${mmData.playerCustomKey}" was not found`, [], 1013, "invalid_code", 404, res);
        }
        const kvDocument = JSON.stringify({
            ip: codeDocument.ip,
            port: codeDocument.port,
            playlist: playlist,
        });
        await global.kv.set(`playerCustomKey:${req.user.accountId}`, kvDocument);
    }
    if (!mmData.isLegacyBuild && (typeof req.query.bucketId !== "string" || req.query.bucketId.split(":").length !== 4)) {
        return res.status(400).end();
    }

    buildUniqueId[req.user.accountId] = mmData.buildUniqueId;

    return res.json({
        "serviceUrl": getServiceUrl(),
        "ticketType": "mms-player",
        "payload": `${req.user.matchmakingId}`,
        "signature": "account"
    });
}

app.get("/fortnite/api/matchmaking/session/findPlayer/*", (req, res) => {
    log.debug(`GET /fortnite/api/matchmaking/session/findPlayer/* called: ${req.originalUrl}`);
    res.json([]);
});

app.get("/fortnite/api/game/v2/matchmakingservice/ticket/player/*", verifyToken, handleTicketRequest);
app.get("/fortnite/api/game/v2/matchmakingservice/ticket/player", verifyToken, handleTicketRequest);
app.get("/fortnite/api/game/v2/matchmakingservice/ticket/player/:accountId", verifyToken, handleTicketRequest);
app.get("/fortnite/api/matchmakingservice/ticket/player/*", verifyToken, handleTicketRequest);
app.get("/fortnite/api/matchmakingservice/ticket/player", verifyToken, handleTicketRequest);
app.get("/fortnite/api/matchmakingservice/ticket/player/:accountId", verifyToken, handleTicketRequest);
app.post("/fortnite/api/game/v2/matchmakingservice/ticket/player/*", verifyToken, handleTicketRequest);
app.post("/fortnite/api/game/v2/matchmakingservice/ticket/player", verifyToken, handleTicketRequest);
app.post("/fortnite/api/game/v2/matchmakingservice/ticket/player/:accountId", verifyToken, handleTicketRequest);
app.post("/fortnite/api/matchmakingservice/ticket/player/*", verifyToken, handleTicketRequest);
app.post("/fortnite/api/matchmakingservice/ticket/player", verifyToken, handleTicketRequest);
app.post("/fortnite/api/matchmakingservice/ticket/player/:accountId", verifyToken, handleTicketRequest);

app.get("/fortnite/api/game/v2/matchmaking/account/:accountId/session/:sessionId", (req, res) => {
    log.debug(`GET /fortnite/api/game/v2/matchmaking/account/${req.params.accountId}/session/${req.params.sessionId} called`);
    res.json({
        "accountId": req.params.accountId,
        "sessionId": req.params.sessionId,
        "key": "none"
    });
});

app.post("/fortnite/api/gamesession/v2/account/:accountId/token/:sessionId", verifyToken, (req, res) => {
    log.debug(`POST /fortnite/api/gamesession/v2/account/${req.params.accountId}/token/${req.params.sessionId} called`);

    const token = Buffer.from(`${req.params.accountId}:${req.params.sessionId}:${Date.now()}`).toString("base64");

    res.json({
        accountId: req.params.accountId,
        sessionId: req.params.sessionId,
        token,
        accessToken: token,
        expiresIn: 3600,
        expiresAt: new Date(Date.now() + (60 * 60 * 1000)).toISOString()
    });
});

app.get("/fortnite/api/matchmaking/session/:sessionId", verifyToken, async (req, res) => {
    log.debug(`GET /fortnite/api/matchmaking/session/${req.params.sessionId} called`);
    const playlist = await global.kv.get(`playerPlaylist:${req.user.accountId}`);
    let kvDocument = await global.kv.get(`playerCustomKey:${req.user.accountId}`);
    if (!kvDocument) {
        const gameServers = config.gameServerIP;
        let selectedServer = gameServers.find(server => server.split(":")[2]?.toLowerCase() === String(playlist || "").toLowerCase());
        if (!selectedServer) {
            selectedServer = gameServers.find(server => server.split(":")[2]?.toLowerCase() === "playlist_defaultsolo");
        }
        if (!selectedServer) {
            log.debug("No server found for playlist", playlist);
            return error.createError("errors.com.epicgames.common.matchmaking.playlist.not_found", `No server found for playlist ${playlist}`, [], 1013, "invalid_playlist", 404, res);
        }
        kvDocument = JSON.stringify({
            ip: selectedServer.split(":")[0],
            port: selectedServer.split(":")[1],
            playlist: selectedServer.split(":")[2]
        });
    }
    let codeKV = JSON.parse(kvDocument);

        let gameServer;
            if (config.gssmm?.enabled) {
            gameServer = gssmm.getGameServer(playlist);
            codeKV.ip = gameServer.ip;
            codeKV.port = gameServer.port;
            log.debug(`[GSSMM] Session endpoint using live server: ${gameServer.ip}:${gameServer.port}`);
        }
    res.json({
        "id": req.params.sessionId,
        "ownerId": functions.MakeID().replace(/-/ig, "").toUpperCase(),
        "ownerName": "[DS]fortnite-liveeugcec1c2e30ubrcore0a-z8hj-1968",
        "serverName": "[DS]fortnite-liveeugcec1c2e30ubrcore0a-z8hj-1968",
        "serverAddress": codeKV.ip,
        "serverPort": codeKV.port,
        "maxPublicPlayers": 220,
        "openPublicPlayers": 175,
        "maxPrivatePlayers": 0,
        "openPrivatePlayers": 0,
        "attributes": {
          "REGION_s": "EU",
          "GAMEMODE_s": "FORTATHENA",
          "ALLOWBROADCASTING_b": true,
          "SUBREGION_s": "GB",
          "DCID_s": "FORTNITE-LIVEEUGCEC1C2E30UBRCORE0A-14840880",
          "tenant_s": "Fortnite",
          "MATCHMAKINGPOOL_s": "Any",
          "STORMSHIELDDEFENSETYPE_i": 0,
          "HOTFIXVERSION_i": 0,
          "PLAYLISTNAME_s": codeKV.playlist,
          "SESSIONKEY_s": functions.MakeID().replace(/-/ig, "").toUpperCase(),
          "TENANT_s": "Fortnite",
          "BEACONPORT_i": 15009
        },
        "publicPlayers": [],
        "privatePlayers": [],
        "totalPlayers": 45,
        "allowJoinInProgress": false,
        "shouldAdvertise": false,
        "isDedicated": false,
        "usesStats": false,
        "allowInvites": false,
        "usesPresence": false,
        "allowJoinViaPresence": true,
        "allowJoinViaPresenceFriendsOnly": false,
        "buildUniqueId": buildUniqueId[req.user.accountId] || "0",
        "lastUpdated": new Date().toISOString(),
        "started": false
      });
});

app.post("/fortnite/api/matchmaking/session/*/join", (req, res) => {
    log.debug("POST /fortnite/api/matchmaking/session/*/join called");
    res.status(204);
    res.end();
});

app.post("/fortnite/api/matchmaking/session/matchMakingRequest", (req, res) => {
    log.debug("POST /fortnite/api/matchmaking/session/matchMakingRequest called");
    res.json([]);
});

app.delete("/fortnite/api/matchmaking/session/:sessionId", (req, res) => {
    log.debug(`DELETE /fortnite/api/matchmaking/session/${req.params.sessionId} called`);
    res.status(204).end();
});

app.post("/fortnite/api/matchmaking/session/:sessionId/leave", (req, res) => {
    log.debug(`POST /fortnite/api/matchmaking/session/${req.params.sessionId}/leave called`);
    res.status(204).end();
});

app.put("/fortnite/api/matchmaking/session/:sessionId", (req, res) => {
    log.debug(`PUT /fortnite/api/matchmaking/session/${req.params.sessionId} called`);
    res.status(204).end();
});

module.exports = app;