const express = require("express");
const app = express.Router();
const log = require("../structs/log.js");
const fs = require("fs");
const config = JSON.parse(fs.readFileSync("./Config/config.json").toString());

let gssmRegistry = {};

app.post("/api/v2/dedicated/service_update", (req, res) => {
    try {
        const { serverAddress, serverAvailable, serverUUID, serverPID } = req.body;

        if (!config.gssmm?.enabled) {
            return res.json({ status: "gssmm_disabled" });
        }

        if (!serverUUID) {
            return res.status(400).json({ status: "error", message: "Missing serverUUID" });
        }

        if (!serverAddress) {
            return res.status(400).json({ status: "error", message: "Missing serverAddress" });
        }

        const addressParts = serverAddress.split(":");
        const ip = addressParts[0] || "127.0.0.1";
        const port = addressParts[1] ? parseInt(addressParts[1]) : 7777;

        gssmRegistry[serverUUID] = {
            address: ip,
            port: port,
            available: serverAvailable === true || serverAvailable === "true",
            pid: serverPID,
            lastUpdate: Date.now()
        };

        log.debug(`[GSSMM] Registered server: uuid=${serverUUID} addr=${ip}:${port} available=${gssmRegistry[serverUUID].available}`);

        return res.json({
            status: "registered",
            serverUUID: serverUUID,
            registeredAt: new Date().toISOString()
        });
    } catch (err) {
        log.error(`[GSSMM] Error in service_update: ${err.message}`);
        return res.status(500).json({ status: "error", message: err.message });
    }
});

app.get("/api/v2/dedicated/status", (req, res) => {
    if (!config.gssmm?.enabled) {
        return res.json({ status: "gssmm_disabled", servers: {} });
    }

    return res.json({
        status: "gssmm_enabled",
        servers: gssmRegistry,
        count: Object.keys(gssmRegistry).length
    });
});

function getGameServer(playlist = "playlist_defaultsolo") {
    if (!config.gssmm?.enabled) {
        const gameServers = config.gameServerIP || [];
        let selectedServer = gameServers.find(server => 
            server.split(":")[2]?.toLowerCase() === playlist.toLowerCase()
        );
        
        if (!selectedServer) {
            selectedServer = gameServers[0] || "127.0.0.1:7777:playlist_defaultsolo";
        }

        const serverParts = selectedServer.split(":");
        return {
            ip: serverParts[0],
            port: serverParts[1] || 7777
        };
    }

    const availableServers = Object.values(gssmRegistry).filter(s => s.available);

    if (availableServers.length === 0) {
        log.warn(`[GSSMM] No available servers in registry, falling back to static config for playlist=${playlist}`);
        const gameServers = config.gameServerIP || [];
        let selectedServer = gameServers.find(server => 
            server.split(":")[2]?.toLowerCase() === playlist.toLowerCase()
        );
        
        if (!selectedServer) {
            selectedServer = gameServers[0] || "127.0.0.1:7777:playlist_defaultsolo";
        }

        const serverParts = selectedServer.split(":");
        return {
            ip: serverParts[0],
            port: serverParts[1] || 7777
        };
    }

    const selectedServer = availableServers[0];
    log.debug(`[GSSMM] Selected server from registry: uuid=${Object.keys(gssmRegistry).find(k => gssmRegistry[k] === selectedServer)} addr=${selectedServer.address}:${selectedServer.port}`);

    return {
        ip: selectedServer.address,
        port: selectedServer.port
    };
}

function cleanupStaleServers() {
    const now = Date.now();
    const HEARTBEAT_TIMEOUT = 60000; // 60 seconds

    let removed = 0;
    for (const uuid in gssmRegistry) {
        if (now - gssmRegistry[uuid].lastUpdate > HEARTBEAT_TIMEOUT) {
            log.warn(`[GSSMM] Removing stale server: uuid=${uuid}`);
            delete gssmRegistry[uuid];
            removed++;
        }
    }

    if (removed > 0) {
        log.debug(`[GSSMM] Cleaned up ${removed} stale servers`);
    }
}

setInterval(cleanupStaleServers, 30000);

module.exports = app;
module.exports.getGameServer = getGameServer;
