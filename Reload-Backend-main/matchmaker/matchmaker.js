const functions = require("../structs/functions.js");
const log = require("../structs/log.js");

let queue = [];
let matchTimer = null;
let countdown = 0;

const INITIAL_COUNTDOWN_SECONDS = 20;

module.exports = async (ws) => {
    const ticketId = functions.MakeID().replace(/-/ig, "");
    const matchId = functions.MakeID().replace(/-/ig, "");
    const sessionId = functions.MakeID().replace(/-/ig, "");

    const player = {
        ws,
        ticketId,
        matchId,
        sessionId,
        state: "Connecting"
    };

    queue.push(player);
    log.debug(`Matchmaker websocket connected. Queue size: ${queue.length}`);

    if (queue.length === 1) {
        countdown = INITIAL_COUNTDOWN_SECONDS;
    } else {
        countdown = Math.max(0, countdown - 3);
    }

    const removePlayer = () => {
        const previousLength = queue.length;
        queue = queue.filter(entry => entry.ws !== ws);

        if (queue.length !== previousLength) {
            log.debug(`Matchmaker websocket disconnected. Queue size: ${queue.length}`);
            updateQueueStates();
        }

        if (queue.length === 0 && matchTimer) {
            clearInterval(matchTimer);
            matchTimer = null;
            countdown = 0;
        }
    };

    ws.on("close", removePlayer);
    ws.on("error", removePlayer);
    ws.on("message", (message) => {
        const text = Buffer.isBuffer(message) ? message.toString() : String(message || "");
        const lowered = text.toLowerCase();

        log.debug(`[Matchmaker] Received message: ${text.substring(0, 200)}`);

        if (lowered.includes("cancel") || lowered.includes("unqueue") || lowered.includes("dequeue")) {
            removePlayer();

            if (ws.readyState === ws.OPEN) {
                ws.close();
            }
            return;
        }

        if (lowered.includes("ready") || lowered.includes("play") || lowered.includes("accept")) {
            log.debug(`[Matchmaker] Ready signal detected from player, advancing state`);
            player.state = "Queued";
            return;
        }
    });

    Connecting(ws);
    await functions.sleep(800);

    if (!queue.find(entry => entry.ws === ws) || ws.readyState !== ws.OPEN) return;

    Waiting(ws);
    
    await functions.sleep(2000);

    if (!queue.find(entry => entry.ws === ws) || ws.readyState !== ws.OPEN) return;

    log.debug(`[Matchmaker] Auto-advancing player from Waiting to Queued after 2s`);
    player.state = "Queued";
    updateQueueStates();
    startMatchmakingTimer();
};

function updateQueueStates() {
    queue.forEach(player => {
        if (player.state !== "Queued") return;
        if (player.ws.readyState !== player.ws.OPEN) return;

        Queued(player.ws, player.ticketId, queue.length, countdown);
    });
}

function startMatchmakingTimer() {
    if (matchTimer) return;

    matchTimer = setInterval(async () => {
        if (queue.length === 0) {
            clearInterval(matchTimer);
            matchTimer = null;
            countdown = 0;
            return;
        }

        if (countdown > 0) {
            countdown--;
            updateQueueStates();
            return;
        }

        const matchedPlayers = [...queue];
        queue = [];
        clearInterval(matchTimer);
        matchTimer = null;

        for (const player of matchedPlayers) {
            if (player.ws.readyState !== player.ws.OPEN) continue;
            player.state = "SessionAssignment";
            SessionAssignment(player.ws, player.matchId);
        }

        await functions.sleep(2000);

        for (const player of matchedPlayers) {
            if (player.ws.readyState !== player.ws.OPEN) continue;
            Join(player.ws, player.matchId, player.sessionId);
        }
    }, 1000);
}

function Connecting(ws) {
    ws.send(JSON.stringify({
        "payload": {
            "state": "Connecting"
        },
        "name": "StatusUpdate"
    }));
}

function Waiting(ws) {
    ws.send(JSON.stringify({
        "payload": {
            "totalPlayers": 1,
            "connectedPlayers": 1,
            "state": "Waiting"
        },
        "name": "StatusUpdate"
    }));
}

function Queued(ws, ticketId, queuedPlayers, estimatedWaitSec) {
    ws.send(JSON.stringify({
        "payload": {
            "ticketId": ticketId,
            "queuedPlayers": queuedPlayers,
            "estimatedWaitSec": estimatedWaitSec,
            "status": {},
            "state": "Queued"
        },
        "name": "StatusUpdate"
    }));
}

function SessionAssignment(ws, matchId) {
    ws.send(JSON.stringify({
        "payload": {
            "matchId": matchId,
            "state": "SessionAssignment"
        },
        "name": "StatusUpdate"
    }));
}

function Join(ws, matchId, sessionId) {
    ws.send(JSON.stringify({
        "payload": {
            "matchId": matchId,
            "sessionId": sessionId,
            "joinDelaySec": 1
        },
        "name": "Play"
    }));
}