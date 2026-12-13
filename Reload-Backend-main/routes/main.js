const express = require("express");
const functions = require("../structs/functions.js");
const fs = require("fs");
const app = express.Router();
const log = require("../structs/log.js");
const path = require("path");
const { getAccountIdData, addEliminationHypePoints, addVictoryHypePoints, deductBusFareHypePoints } = require("./../structs/functions.js");
const { verifyToken, verifyClient } = require("../tokenManager/tokenVerify.js");
const User = require("../model/user.js");
const Arena = require("../model/arena.js");
const { userInfo } = require("os");
const config = JSON.parse(fs.readFileSync("./Config/config.json").toString());
const advertisedGameVersion = String(config.bGameVersion || "27.11");
const advertisedBuildVersion = `++Fortnite+Release-${advertisedGameVersion}-CL-0-Windows`;

function resolveCloudDirBinaries() {
    const cloudDir = path.join(__dirname, "..", "responses", "CloudDir");

    const preferredManifest = path.join(cloudDir, "ReloadBackend.manifest");
    const preferredChunk = path.join(cloudDir, "ReloadBackend.chunk");

    if (fs.existsSync(preferredManifest) && fs.existsSync(preferredChunk)) {
        return {
            manifestName: "ReloadBackend.manifest",
            chunkName: "ReloadBackend.chunk",
            manifestPath: preferredManifest,
            chunkPath: preferredChunk,
            signature: "ReloadBackend"
        };
    }

    const entries = fs.existsSync(cloudDir) ? fs.readdirSync(cloudDir) : [];
    const manifestName = entries.find((entry) => entry.toLowerCase().endsWith(".manifest"));
    const chunkName = entries.find((entry) => entry.toLowerCase().endsWith(".chunk"));

    if (!manifestName || !chunkName) {
        return null;
    }

    const signature = path.parse(manifestName).name || "ReloadBackend";

    return {
        manifestName,
        chunkName,
        manifestPath: path.join(cloudDir, manifestName),
        chunkPath: path.join(cloudDir, chunkName),
        signature
    };
}

function loadCompetitiveEventList() {
    const arenaPath = path.join(__dirname, "./../responses/Competetive/Arena/eventlist_arena.json");
    const tournamentsPath = path.join(__dirname, "./../responses/Competetive/All tournaments/eventlist_tournaments.json");
    const fallbackPath = path.join(__dirname, "./../responses/eventlistactive.json");

    if (fs.existsSync(arenaPath) && fs.existsSync(tournamentsPath)) {
        const arenaData = JSON.parse(fs.readFileSync(arenaPath, "utf-8"));
        const tournamentData = JSON.parse(fs.readFileSync(tournamentsPath, "utf-8"));

        return {
            events: [...(arenaData.events || []), ...(tournamentData.events || [])],
            player: arenaData.player || tournamentData.player || {
                accountId: "",
                gameId: "Fortnite",
                persistentScores: { Hype: 0 },
                tokens: ["ARENA_S24_Division1"]
            },
            templates: [...(arenaData.templates || []), ...(tournamentData.templates || [])]
        };
    }

    return JSON.parse(fs.readFileSync(fallbackPath, "utf-8"));
}

function buildTournamentHistory(eventId, eventWindowId) {
    const eventList = loadCompetitiveEventList();
    const selectedEvents = (eventList.events || []).filter((event) => {
        if (eventId && event.eventId !== eventId) return false;
        return true;
    });

    const historyEntries = [];

    selectedEvents.forEach((event) => {
        (event.eventWindows || []).forEach((window) => {
            if (eventWindowId && window.eventWindowId !== eventWindowId) return;

            historyEntries.push({
                scoreKey: {
                    gameId: "Fortnite",
                    eventId: event.eventId,
                    eventWindowId: window.eventWindowId,
                    _scoreId: null
                },
                teamId: "",
                teamAccountIds: [],
                liveSessionId: null,
                pointsEarned: 0,
                score: 0,
                rank: 0,
                percentile: 0,
                pointBreakdown: {},
                sessionHistory: []
            });
        });
    });

    return historyEntries;
}

function buildRecommendedChatRoomsResponse() {
    if (!config.chat.EnableGlobalChat) {
        return {};
    }

    const rooms = [{ roomName: "reloadbackendglobal" }];
    return {
        GlobalChatRooms: rooms,
        globalChatRooms: rooms,
        FounderChatRooms: [],
        founderChatRooms: []
    };
}


app.post("/fortnite/api/game/v2/chat/*/*/*/pc", (req, res) => {
    log.debug("POST /fortnite/api/game/v2/chat/*/*/*/pc called");
    const resp = buildRecommendedChatRoomsResponse();

    res.json(resp);
});

app.post("/fortnite/api/game/v2/chat/*/*/pc", (req, res) => {
    log.debug("POST /fortnite/api/game/v2/chat/*/*/pc called");
    const resp = buildRecommendedChatRoomsResponse();

    res.json(resp);
});

app.get("/fortnite/api/game/v2/chat/*/*/*/pc", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/chat/*/*/*/pc called");
    const resp = buildRecommendedChatRoomsResponse();

    res.json(resp);
});

app.post("/fortnite/api/game/v2/tryPlayOnPlatform/account/*", (req, res) => {
    log.debug("POST /fortnite/api/game/v2/tryPlayOnPlatform/account/* called");
    res.setHeader("Content-Type", "text/plain");
    res.send(true);
});

function getLocalBaseUrl(req) {
    const forwardedProto = req.headers["x-forwarded-proto"];
    const protocol = forwardedProto ? String(forwardedProto).split(",")[0].trim() : req.protocol;
    return `${protocol}://${req.get("host")}/`;
}

function buildDistributionPoints(req) {
    const localBase = getLocalBaseUrl(req);
    return {
        "distributions": [
            localBase,
            "https://download.epicgames.com/",
            "https://download2.epicgames.com/",
            "https://download3.epicgames.com/",
            "https://download4.epicgames.com/",
            "https://epicgames-download1.akamaized.net/"
        ]
    };
}

app.get("/launcher/api/public/distributionpoints/", (req, res) => {
    log.debug("GET /launcher/api/public/distributionpoints/ called");
    res.json(buildDistributionPoints(req));
});

app.get("/launcher/api/public/distributionpoints", (req, res) => {
    log.debug("GET /launcher/api/public/distributionpoints called");
    res.json(buildDistributionPoints(req));
});

app.get("/launcher/api/public/assets/*", async (req, res) => {
    const localBase = getLocalBaseUrl(req);
    const binaries = resolveCloudDirBinaries();

    if (!binaries) {
        log.error("CloudDir manifest/chunk files are missing in responses/CloudDir");
        return res.status(503).json({
            error: "cloud_files_missing",
            message: "No .manifest/.chunk files found in responses/CloudDir"
        });
    }

    res.json({
        "appName": "FortniteContentBuilds",
        "labelName": "ReloadBackend",
        "buildVersion": advertisedBuildVersion,
        "catalogItemId": "5cb97847cee34581afdbc445400e2f77",
        "expires": "9999-12-31T23:59:59.999Z",
        "items": {
            "MANIFEST": {
                "signature": binaries.signature,
                "distribution": localBase,
                "path": `Builds/Fortnite/Content/CloudDir/${binaries.manifestName}`,
                "hash": "55bb954f5596cadbe03693e1c06ca73368d427f3",
                "additionalDistributions": []
            },
            "CHUNKS": {
                "signature": binaries.signature,
                "distribution": localBase,
                "path": `Builds/Fortnite/Content/CloudDir/${binaries.chunkName}`,
                "additionalDistributions": []
            }
        },
        "assetId": "FortniteContentBuilds"
    });
})

app.get("/Builds/Fortnite/Content/CloudDir/*.manifest", async (req, res) => {
    const binaries = resolveCloudDirBinaries();

    if (!binaries) {
        return res.status(404).end();
    }

    res.set("Content-Type", "application/octet-stream");
    const manifest = fs.readFileSync(binaries.manifestPath);
    res.status(200).send(manifest).end();
})

app.get("/Builds/Fortnite/Content/CloudDir/*.chunk", async (req, res) => {
    const binaries = resolveCloudDirBinaries();

    if (!binaries) {
        return res.status(404).end();
    }

    res.set("Content-Type", "application/octet-stream");
    const chunk = fs.readFileSync(binaries.chunkPath);
    res.status(200).send(chunk).end();
})

app.post("/fortnite/api/game/v2/grant_access/*", async (req, res) => {
    log.debug("POST /fortnite/api/game/v2/grant_access/* called");
    res.json({});
    res.status(204);
})

app.post("/api/v1/user/setting", async (req, res) => {
    log.debug("POST /api/v1/user/setting called");
    res.json([]);
})

app.get("/Builds/Fortnite/Content/CloudDir/*.ini", async (req, res) => {
    const ini = fs.readFileSync(path.join(__dirname, "..", "responses", "CloudDir", "Full.ini"));

    res.status(200).send(ini).end();
})

app.get("/waitingroom/api/waitingroom", (req, res) => {
    log.debug("GET /waitingroom/api/waitingroom called");
    res.status(204);
    res.end();
}); 

app.get("/socialban/api/public/v1/*", (req, res) => {
    log.debug("GET /socialban/api/public/v1/* called");
    res.json({
        "bans": [],
        "warnings": []
    });
});

app.get("/images/:imageName", (req, res) => {
    const imageUrl = `https://fortnite-public-service-prod11.ol.epicgames.com/images/${req.params.imageName}`;
    res.redirect(imageUrl);
});

app.get("/fortnite/api/game/v2/events/tournamentandhistory/*/EU/WindowsClient", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/events/tournamentandhistory/*/EU/WindowsClient called");
    const eventList = loadCompetitiveEventList();
    
    const events = (eventList.events || []).map(event => ({
        ...event,
        eventWindows: (event.eventWindows || []).map(window => ({
            ...window,
            visibility: "unlocked",
            canLiveSpectate: true,
            isTBD: false
        }))
    }));
    
    res.json({
        events: events,
        templates: eventList.templates || []
    });
});

app.get("/api/v1/events/Fortnite/:eventId/history/:accountId", (req, res) => {
    const { eventId } = req.params;
    const history = buildTournamentHistory(eventId);
    res.json(history);
});

app.get("/api/v1/events/Fortnite/:eventId/:eventWindowId/history/:accountId", (req, res) => {
    const { eventId, eventWindowId } = req.params;
    const history = buildTournamentHistory(eventId, eventWindowId);
    res.json(history);
});

app.get("/fortnite/api/statsv2/account/:accountId", (req, res) => {
    log.debug(`GET /fortnite/api/statsv2/account/${req.params.accountId} called`);
    res.json({
        "startTime": 0,
        "endTime": 0,
        "stats": {},
        "accountId": req.params.accountId
    });
});

app.get("/statsproxy/api/statsv2/account/:accountId", (req, res) => {
    log.debug(`GET /statsproxy/api/statsv2/account/${req.params.accountId} called`);
    res.json({
        "startTime": 0,
        "endTime": 0,
        "stats": {},
        "accountId": req.params.accountId
    });
});

app.get("/fortnite/api/stats/accountId/:accountId/bulk/window/alltime", (req, res) => {
    log.debug(`GET /fortnite/api/stats/accountId/${req.params.accountId}/bulk/window/alltime called`);
    res.json({
        "startTime": 0,
        "endTime": 0,
        "stats": {},
        "accountId": req.params.accountId
    });
});

app.get("/d98eeaac-2bfa-4bf4-8a59-bdc95469c693", async (req, res) => {
    res.json({
        "playlist": "PD94bWwgdmVyc2lvbj0iMS4wIiBlbmNvZGluZz0idXRmLTgiPz4KPE1QRCB4bWxucz0idXJuOm1wZWc6ZGFzaDpzY2hlbWE6bXBkOjIwMTEiIHhtbG5zOnhzaT0iaHR0cDovL3d3dy53My5vcmcvMjAwMS9YTUxTY2hlbWEtaW5zdGFuY2UiIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB4c2k6c2NoZW1hTG9jYXRpb249InVybjptcGVnOkRBU0g6c2NoZW1hOk1QRDoyMDExIGh0dHA6Ly9zdGFuZGFyZHMuaXNvLm9yZy9pdHRmL1B1YmxpY2x5QXZhaWxhYmxlU3RhbmRhcmRzL01QRUctREFTSF9zY2hlbWFfZmlsZXMvREFTSC1NUEQueHNkIiBwcm9maWxlcz0idXJuOm1wZWc6ZGFzaDpwcm9maWxlOmlzb2ZmLWxpdmU6MjAxMSIgdHlwZT0ic3RhdGljIiBtZWRpYVByZXNlbnRhdGlvbkR1cmF0aW9uPSJQVDMwLjIxM1MiIG1heFNlZ21lbnREdXJhdGlvbj0iUFQyLjAwMFMiIG1pbkJ1ZmZlclRpbWU9IlBUNC4xMDZTIj4KICA8QmFzZVVSTD5odHRwczovL2ZvcnRuaXRlLXB1YmxpYy1zZXJ2aWNlLXByb2QxMS5vbC5lcGljZ2FtZXMuY29tL2F1ZGlvL0phbVRyYWNrcy9PR1JlbWl4LzwvQmFzZVVSTD4KICA8UHJvZ3JhbUluZm9ybWF0aW9uPjwvUHJvZ3JhbUluZm9ybWF0aW9uPgogIDxQZXJpb2QgaWQ9IjAiIHN0YXJ0PSJQVDBTIj4KICAgIDxBZGFwdGF0aW9uU2V0IGlkPSIwIiBjb250ZW50VHlwZT0iYXVkaW8iIHN0YXJ0V2l0aFNBUD0iMSIgc2VnbWVudEFsaWdubWVudD0idHJ1ZSIgYml0c3RyZWFtU3dpdGNoaW5nPSJ0cnVlIj4KICAgICAgPFJlcHJlc2VudGF0aW9uIGlkPSIwIiBhdWRpb1NhbXBsaW5nUmF0ZT0iNDgwMDAiIGJhbmR3aWR0aD0iMTI4MDAwIiBtaW1lVHlwZT0iYXVkaW8vbXA0IiBjb2RlY3M9Im1wNGEuNDAuMiI+CiAgICAgICAgPFNlZ21lbnRUZW1wbGF0ZSBkdXJhdGlvbj0iMjAwMDAwMCIgdGltZXNjYWxlPSIxMDAwMDAwIiBpbml0aWFsaXphdGlvbj0iaW5pdF8kUmVwcmVzZW50YXRpb25JRCQubXA0IiBtZWRpYT0ic2VnbWVudF8kUmVwcmVzZW50YXRpb25JRCRfJE51bWJlciQubTRzIiBzdGFydE51bWJlcj0iMSI+PC9TZWdtZW50VGVtcGxhdGU+CiAgICAgICAgPEF1ZGlvQ2hhbm5lbENvbmZpZ3VyYXRpb24gc2NoZW1lSWRVcmk9InVybjptcGVnOmRhc2g6MjMwMDM6MzphdWRpb19jaGFubmVsX2NvbmZpZ3VyYXRpb246MjAxMSIgdmFsdWU9IjIiPjwvQXVkaW9DaGFubmVsQ29uZmlndXJhdGlvbj4KICAgICAgPC9SZXByZXNlbnRhdGlvbj4KICAgIDwvQWRhcHRhdGlvblNldD4KICA8L1BlcmlvZD4KPC9NUEQ+",
        "playlistType": "application/dash+xml",
        "metadata": {
            "assetId": "",
            "baseUrls": [
                "https://fortnite-public-service-prod11.ol.epicgames.com/audio/JamTracks/OGRemix/"
            ],
            "supportsCaching": true,
            "ucp": "a",
            "version": "f2528fa1-5f30-42ff-8ae5-a03e3b023a0a"
        }
    })
})

app.post("/fortnite/api/feedback/*", (req, res) => {
    log.debug("POST /fortnite/api/feedback/* called");
    res.status(200);
    res.end();
});

app.get("/api/v1/access/fortnite/client-feedback*", (req, res) => {
    log.debug("GET /api/v1/access/fortnite/client-feedback* called");
    res.json({
        uploadType: "direct",
        url: `http://127.0.0.1:${config.port}/fortnite/api/feedback/upload`,
        method: "POST",
        headers: {}
    });
});

app.get("/api/v1/access/fortnite/*", (req, res) => {
    log.debug("GET /api/v1/access/fortnite/* called");
    res.json({
        uploadType: "direct",
        url: `http://127.0.0.1:${config.port}/fortnite/api/feedback/upload`,
        method: "POST",
        headers: {}
    });
});

app.post("/fortnite/api/statsv2/query", (req, res) => {
    log.debug("POST /fortnite/api/statsv2/query called");
    res.json([]);
});

app.post("/statsproxy/api/statsv2/query", (req, res) => {
    log.debug("POST /statsproxy/api/statsv2/query called");
    res.json([]);
});

app.post("/fortnite/api/game/v2/events/v2/setSubgroup/*", (req, res) => {
    log.debug("POST /fortnite/api/game/v2/events/v2/setSubgroup/* called");
    res.status(204);
    res.end();
});

app.get("/fortnite/api/game/v2/enabled_features", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/enabled_features called");
    res.json([]);
});

app.get("/api/v1/events/Fortnite/download/:accountId", async (req, res) => { // 192
    const accountId = req.params.accountId
    try {
        console.log(req.params);

        //console.log("Arena default log");
        //console.log("accountId: " + accountId);
        log.ArenaManagerLog(`accountId: ${accountId}`);
        log.ArenaLog(`Fetching Arena data for AccountId: ${accountId}`);
    
        const playerData = await Arena.findOne( {accountId: accountId});
        const rawHype = playerData?.hype;
        const rawDivision = playerData?.division;
        const hypePoints = Number.isFinite(Number(rawHype)) ? Number(rawHype) : 0;
        const normalizedDivision = Number.isFinite(Number(rawDivision)) ? Math.floor(Number(rawDivision)) : 0;
        const division = Math.max(0, Math.min(9, normalizedDivision));
        const events = loadCompetitiveEventList();
        /*console.log("Total Hype Points: " + hypePoints);
        console.log("Arena points SHOULD BE saved now!!!");*/
        log.ArenaManagerLog(`Total Hype Points: ${hypePoints}`);
        log.ArenaManagerLog(`Arena points SHOULD BE saved now!!!`);
        events.player = {
            accountId: accountId,
            gameId: "Fortnite",
            persistentScores: {
                Hype: hypePoints
            },
            tokens: [
                `ARENA_S24_Division${division + 1}`
            ]
            
        };
        
        res.json(events);

    } catch (error) {
        console.error("Error fetching Arena data:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
}); //220

app.get("/fortnite/api/game/v2/twitch/*", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/twitch/* called");  // maybe
    res.status(200);
    res.end();
});

app.get("/fortnite/api/game/v2/world/info", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/world/info called");
    res.json({});
});

app.post("/fortnite/api/game/v2/chat/*/recommendGeneralChatRooms/pc", (req, res) => {
    log.debug("POST /fortnite/api/game/v2/chat/*/recommendGeneralChatRooms/pc called");
    const resp = buildRecommendedChatRoomsResponse();
    res.json(resp);
});

app.get("/fortnite/api/game/v2/chat/*/recommendGeneralChatRooms/pc", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/chat/*/recommendGeneralChatRooms/pc called");
    const resp = buildRecommendedChatRoomsResponse();
    res.json(resp);
});

app.post("/fortnite/api/game/v2/chat/*/recommendGeneralChatRooms", (req, res) => {
    log.debug("POST /fortnite/api/game/v2/chat/*/recommendGeneralChatRooms called");
    const resp = buildRecommendedChatRoomsResponse();
    res.json(resp);
});

app.get("/fortnite/api/game/v2/chat/*/recommendGeneralChatRooms", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/chat/*/recommendGeneralChatRooms called");
    const resp = buildRecommendedChatRoomsResponse();
    res.json(resp);
});

app.get("/presence/api/v1/_/*/last-online", async (req, res) => {
    log.debug("GET /presence/api/v1/_/*/last-online called");
    res.json({})
})

app.get("/fortnite/api/receipts/v1/account/*/receipts", (req, res) => {
    log.debug("GET /fortnite/api/receipts/v1/account/*/receipts called");
    res.json([]);
});

app.get("/fortnite/api/game/v2/leaderboards/cohort/*", (req, res) => {
    log.debug("GET /fortnite/api/game/v2/leaderboards/cohort/* called");
    res.json([]);
});

async function handleFortniteAssets(req, res) {
    log.debug("POST /api/v1/assets/Fortnite/*/* called");
    const requestBody = req.body && typeof req.body === "object" ? req.body : {};

    if (Object.prototype.hasOwnProperty.call(requestBody, "FortCreativeDiscoverySurface")) {
        const discovery_api_assets = require("./../responses/Discovery/discovery_api_assets.json");
        return res.json(discovery_api_assets)
    } else {
        res.json({
            "FortCreativeDiscoverySurface": {
                "meta": {
                    "promotion": requestBody.FortCreativeDiscoverySurface ?? null
                },
                "assets": {}
            }
        })
    }
}

app.post("/api/v1/assets/Fortnite/*/*", handleFortniteAssets);
app.post("/api/v1/assets/Fortnite/*", handleFortniteAssets);

app.get("/region", async (req, res) => {
    log.debug("GET /region called");
    res.json({
        "continent": {
            "code": "EU",
            "geoname_id": 6255148,
            "names": {
                "de": "Europa",
                "en": "Europe",
                "es": "Europa",
                "it": "Europa",
                "fr": "Europe",
                "ja": "ヨーロッパ",
                "pt-BR": "Europa",
                "ru": "Европа",
                "zh-CN": "欧洲"
            }
        },
        "country": {
            "geoname_id": 2635167,
            "is_in_european_union": false,
            "iso_code": "GB",
            "names": {
                "de": "UK",
                "en": "United Kingdom",
                "es": "RU",
                "it": "Stati Uniti",
                "fr": "Royaume Uni",
                "ja": "英国",
                "pt-BR": "Reino Unido",
                "ru": "Британия",
                "zh-CN": "英国"
            }
        },
        "subdivisions": [
            {
                "geoname_id": 6269131,
                "iso_code": "ENG",
                "names": {
                    "de": "England",
                    "en": "England",
                    "es": "Inglaterra",
                    "it": "Inghilterra",
                    "fr": "Angleterre",
                    "ja": "イングランド",
                    "pt-BR": "Inglaterra",
                    "ru": "Англия",
                    "zh-CN": "英格兰"
                }
            },
            {
                "geoname_id": 3333157,
                "iso_code": "KEC",
                "names": {
                    "en": "Royal Kensington and Chelsea"
                }
            }
        ]
    })
})

app.get("/region/check", async (req, res) => {
    log.debug("GET /region/check called");
    res.status(204).end();
});

app.all("/v1/epic-settings/public/users/*/values", async (req, res) => {
    res.json({});
})

function resolveAccountIdFromRequest(req) {
    if (req.params?.accountId) {
        return req.params.accountId;
    }

    const wildcardPath = req.params?.[0];
    if (wildcardPath && String(wildcardPath).trim().length > 0) {
        return String(wildcardPath).split("/")[0];
    }

    return req.query?.accountId || "";
}

async function getTrackedPlaylistForAccount(accountId) {
    if (!accountId || !global.kv || typeof global.kv.get !== "function") {
        return "";
    }

    const playlist = await global.kv.get(`playerPlaylist:${accountId}`);
    return typeof playlist === "string" ? playlist.toLowerCase() : "";
}

async function isArenaEligibleForAccount(accountId) {
    if (!accountId || !global.kv || typeof global.kv.get !== "function") {
        return false;
    }

    const value = await global.kv.get(`playerArenaEligible:${accountId}`);
    return String(value || "0") === "1";
}

function isArenaPlaylist(playlist) {
    if (typeof playlist !== "string") {
        return false;
    }

    const normalized = playlist.toLowerCase();
    return normalized === "playlist_comp_solo"
        || normalized.startsWith("playlist_showdown")
        || normalized.startsWith("playlist_showdowntournament");
}

async function handleBrInventory(req, res) {
    const accountId = resolveAccountIdFromRequest(req) || "unknown";
    log.debug(`GET /fortnite/api/game/v2/br-inventory/account/${accountId} called`);
    res.json({
        "stash": {
            "globalcash": 0
        }
    })
}

app.get("/fortnite/api/game/v2/br-inventory/account/:accountId", handleBrInventory);
app.get("/fortnite/api/game/v2/br-inventory/account/*", handleBrInventory);

async function handleDataRouterPublicData(req, res) {
    try {
        const accountId = getAccountIdData(req.query.UserID);
        const data = req.body.Events;
        const trackedPlaylist = await getTrackedPlaylistForAccount(accountId);
        const arenaEligibleForAccount = await isArenaEligibleForAccount(accountId);
        const shouldTrackArenaHype = isArenaPlaylist(trackedPlaylist) && arenaEligibleForAccount;

        if (Array.isArray(data) && data.length > 0) {
            const findUser = await User.findOne({accountId});

            if (findUser) {
                for (const event of data) {
                    const { EventName, ProviderType, PlayerKilledPlayerEventCount } = event;

                    if (EventName && ProviderType === "Client") {
                        const playerKills = Number(PlayerKilledPlayerEventCount) || 0;

                        switch (EventName) {
                            case "Athena.ClientWonMatch": // When a player wins a match        // MAYBE!!!!

                                if (!shouldTrackArenaHype) {
                                    break;
                                }

                                await addVictoryHypePoints(findUser);

                               //console.log(`Added victory hype points for AccountId: ${accountId}`);
                               log.ArenaHypeLog(`Added victory hype points for AccountId: ${accountId}`);


                                break;
                            case "Combat.AthenaClientEngagement": // When a player kill someone

                                if (!shouldTrackArenaHype) {
                                    break;
                                }

                                for (let i = 0; i < playerKills; i++) {
                                    await addEliminationHypePoints(findUser);
                                  //console.log(`Added elimination hype points for AccountId: ${accountId}`);
                                  log.ArenaHypeLog(`Added elimination hype points for AccountId: ${accountId}`);
                                }

                                break;

                            case "Combat.ClientPlayerDeath": // When a player dies

                                if (!shouldTrackArenaHype) {
                                    break;
                                }

                                await deductBusFareHypePoints(findUser);

                               //console.log(`Deducted bus fare hype points for AccountId: ${accountId}`);
                               log.ArenaHypeLog(`Deducted bus fare hype points for AccountId: ${accountId}`);

                                break;
                            default:
                                log.debug(`Event List: ${EventName}`); // If you want to get all the events, remove the comment from here
                                //console.log(`Event List: ${EventName}`);
                                break;
                        }
                    }
                }
            } else {
             //console.log(`User notfound!`);
            }
        }

        res.status(204).end();
    } catch (error) {
        log.error("Error processing data:", error);
        console.log("Error processing data:", error);
        res.status(500).send("Internal Server Error");
    }
}

app.post("/datarouter/api/v1/public/data", handleDataRouterPublicData);
app.post("/datarouter/api/v1/public/data/clients", handleDataRouterPublicData);
app.post("/datarouter/api/v1/public/data/*", handleDataRouterPublicData);
app.post("/telemetry/data/datarouter/api/v1/public/data", handleDataRouterPublicData);
app.post("/telemetry/data/datarouter/api/v1/public/data/*", handleDataRouterPublicData);

app.get("/hotconfigs/v2/livefn.json", (req, res) => {
    res.json({});
});

app.head("/ias/fortnite/:asset", (req, res) => {
    res.status(200).end();
});

app.get("/content-controls/:accountId", (req, res) => {
    res.json({
        accountId: req.params.accountId,
        pinRequired: false,
        ageVerificationRequired: false,
        controlsEnabled: false,
        maxAllowedContentRating: "UNRATED"
    });
});

app.get("/content-controls/:accountId/rules/namespaces/fn", (req, res) => {
    res.json([]);
});

app.post("/content-controls/:accountId/verify-pin", (req, res) => {
    res.json({
        accountId: req.params.accountId,
        valid: true
    });
});

app.get("/epic/friends/v1/:accountId/blocklist", (req, res) => {
    res.json({
        blockedUsers: []
    });
});

app.put("/profile/play_region", (req, res) => {
    res.status(204).end();
});

app.put("/profile/languages", (req, res) => {
    res.status(204).end();
});

app.put("/profile/privacy_settings", (req, res) => {
    res.status(204).end();
});

app.get("/api/v2/interactions/latest/Fortnite/:accountId", (req, res) => {
    res.json({
        accountId: req.params.accountId,
        interactions: []
    });
});

app.get("/api/v2/interactions/aggregated/Fortnite/:accountId", (req, res) => {
    res.json({
        accountId: req.params.accountId,
        interactions: {}
    });
});

app.get("/api/v1/lfg/Fortnite/users/:accountId/settings", (req, res) => {
    res.json({
        userId: req.params.accountId,
        autoJoin: false,
        allowInvites: true
    });
});

app.get("/party/api/v1/Fortnite/user/:accountId/settings/privacy", (req, res) => {
    res.json({
        accountId: req.params.accountId,
        partyType: "Public",
        onlyLeaderFriendsCanJoin: false,
        inviteRestriction: "AnyMember"
    });
});

app.get("/api/content/v2/launch-data", (req, res) => {
    res.json({});
});

app.get("/api/v1/links/history/:accountId", (req, res) => {
    res.json({
        results: [],
        hasMore: false
    });
});

app.get("/api/v1/public/accounts", async (req, res) => {
    const queryAccountIds = req.query.accountId;
    const requestedIds = [];

    if (Array.isArray(queryAccountIds)) {
        requestedIds.push(...queryAccountIds.map(String));
    } else if (typeof queryAccountIds === "string") {
        requestedIds.push(...queryAccountIds.split(",").map((value) => value.trim()).filter(Boolean));
    }

    if (!requestedIds.length) {
        return res.json([]);
    }

    const users = await User.find({ accountId: { $in: requestedIds } }).lean();
    const usersByAccountId = new Map(users.map((user) => [user.accountId, user]));

    const response = requestedIds.map((accountId) => {
        const user = usersByAccountId.get(accountId);
        return {
            id: accountId,
            displayName: user?.username || "Unknown",
            externalAuths: {}
        };
    });

    res.json(response);
});

app.get("/app_installation/status", (req, res) => {
    res.json({
        appName: "Fortnite",
        status: "UNKNOWN"
    });
});

app.post("/api/v1/links/favorites/:accountId/check", (req, res) => {
    const results = [];
    const linkCodes = Array.isArray(req.body?.linkCodes) ? req.body.linkCodes : [];

    for (const linkCode of linkCodes) {
        results.push({
            accountId: req.params.accountId,
            linkCode,
            isFavorite: false
        });
    }

    res.json({
        results,
        hasMore: false
    });
});

app.post("/api/v1/fortnite-br/surfaces/dmotd/target", (req, res) => {
    log.debug("POST /api/v1/fortnite-br/surfaces/dmotd/target called");

    const memory = functions.GetVersionInfo(req);
    const season = Number(memory?.season || 0);
    const imgUrl = "https://cdn2.unrealengine.com/Fortnite/fortnite-game/playlisttiles/BR04_LTM_SoloShowdown-1024x512-0f522b0881adebfe241c6527f03c9140f70b88a7.png";

    return res.json({
        contentType: "collection",
        contentId: "fortnite-br-br-motd-collection",
        tcId: "8784961a-44e7-4fd5-82a6-8ef11e8c211d",
        contentMeta: '{"c93adbc7a8a9f94a916de62aa443e2d6":["93eff180-1465-496e-9be4-c02ef810ad82"]}',
        contentItems: [
            {
                contentType: "content-item",
                contentId: "93eff180-1465-496e-9be4-c02ef810ad82",
                tcId: "5085a6fa-108c-4f0c-abdd-3259c6406890",
                contentFields: {
                    Buttons: [
                        {
                            Action: {
                                _type: "MotdDiscoveryAction",
                                category: "set_br_playlists",
                                islandCode: "set_br_playlists",
                                shouldOpen: true
                            },
                            Style: "0",
                            Text: "Play Now",
                            _type: "Button"
                        }
                    ],
                    FullScreenBackground: {
                        Image: [
                            { width: 1920, height: 1080, url: imgUrl },
                            { width: 960, height: 540, url: imgUrl }
                        ],
                        _type: "FullScreenBackground"
                    },
                    FullScreenBody: "Vindertech backend is online.",
                    FullScreenTitle: `Vindertech S${season} (DMOTD)`,
                    TeaserBackground: {
                        Image: [{ width: 1024, height: 512, url: imgUrl }],
                        _type: "TeaserBackground"
                    },
                    TeaserTitle: "Vindertech News",
                    VerticalTextLayout: false
                },
                contentSchemaName: "DynamicMotd",
                contentHash: "c93adbc7a8a9f94a916de62aa443e2d6"
            }
        ]
    });
});

app.post("/api/v1/fortnite-br/surfaces/:surface/target", (req, res, next) => {
    const surface = String(req.params.surface || "").toLowerCase();
    if (surface === "motd" || surface === "dmotd") {
        return next();
    }

    log.debug(`POST /api/v1/fortnite-br/surfaces/${surface}/target called`);
    return res.json({ targeting: [] });
});

module.exports = app;