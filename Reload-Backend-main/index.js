const express = require("express");
const mongoose = require("mongoose");
const fs = require("fs");
const rateLimit = require("express-rate-limit");
const jwt = require("jsonwebtoken");
const path = require("path");
const kv = require("./structs/kv.js");
const config = JSON.parse(fs.readFileSync("./Config/config.json").toString());
const WebSocket = require('ws');
const https = require("https");
const { milisecstillnextrotation, rotateshop } = require("./structs/autorotate.js");
const { promptAfterStartup } = require("./structs/autorotatev2.js");




const log = require("./structs/log.js");


const error = require("./structs/error.js");
const functions = require("./structs/functions.js");
const CheckForUpdate = require("./structs/checkforupdate.js");
const AutoBackendRestart = require("./structs/autobackendrestart.js");

const app = express();

if (!fs.existsSync("./ClientSettings")) fs.mkdirSync("./ClientSettings");

global.JWT_SECRET = functions.MakeID();
const PORT = config.port;
const WEBSITEPORT = config.Website.websiteport;

let httpsServer;

if (config.bEnableHTTPS) {
    const httpsOptions = {
        cert: fs.readFileSync(config.ssl.cert),
        ca: fs.existsSync(config.ssl.ca) ? fs.readFileSync(config.ssl.ca) : undefined,
        key: fs.readFileSync(config.ssl.key)
    };

    httpsServer = https.createServer(httpsOptions, app);
}

if (!fs.existsSync("./ClientSettings")) fs.mkdirSync("./ClientSettings");


global.JWT_SECRET = functions.MakeID();

console.log('Welcome to Vindertech Backend!');
// diable it for now
/*console.log(`\x1b[94m 
    ██╗   ██╗██╗███╗   ██╗██████╗ ███████╗██████╗ ████████╗███████╗ ██████╗██╗  ██╗
    ██║   ██║██║████╗  ██║██╔══██╗██╔════╝██╔══██╗╚══██╔══╝██╔════╝██╔════╝██║  ██║
    ██║   ██║██║██╔██╗ ██║██║  ██║█████╗  ██████╔╝   ██║   █████╗  ██║     ███████║
    ╚██╗ ██╔╝██║██║╚██╗██║██║  ██║██╔══╝  ██╔══██╗   ██║   ██╔══╝  ██║     ██╔══██║
     ╚████╔╝ ██║██║ ╚████║██████╔╝███████╗██║  ██║   ██║   ███████╗╚██████╗██║  ██║
      ╚═══╝  ╚═╝╚═╝  ╚═══╝╚═════╝ ╚══════╝╚═╝  ╚═╝   ╚═╝   ╚══════╝ ╚═════╝╚═╝  ╚═╝

                    ██████╗  █████╗  ██████╗██╗  ██╗███████╗███╗   ██╗██████╗ 
                    ██╔══██╗██╔══██╗██╔════╝██║ ██╔╝██╔════╝████╗  ██║██╔══██╗
                    ██████╔╝███████║██║     █████╔╝ █████╗  ██╔██╗ ██║██║  ██║
                    ██╔══██╗██╔══██║██║     ██╔═██╗ ██╔══╝  ██║╚██╗██║██║  ██║
                    ██████╔╝██║  ██║╚██████╗██║  ██╗███████╗██║ ╚████║██████╔╝
                    ╚═════╝ ╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝╚══════╝╚═╝  ╚═══╝╚═════╝

\x1b[35mThis is a modded backend created by: Burlone, based on work by Lawin.\nGithub: https://github.com/Ducki67/Alpha-OG-Fortnite\x1b[0m \n\n`);
*/

const tokens = JSON.parse(fs.readFileSync("./tokenManager/tokens.json").toString());

for (let tokenType in tokens) {
    for (let tokenIndex in tokens[tokenType]) {
        let decodedToken = jwt.decode(tokens[tokenType][tokenIndex].token.replace("eg1~", ""));

        if (DateAddHours(new Date(decodedToken.creation_date), decodedToken.hours_expire).getTime() <= new Date().getTime()) {
            tokens[tokenType].splice(Number(tokenIndex), 1);
        }
    }
}

fs.writeFileSync("./tokenManager/tokens.json", JSON.stringify(tokens, null, 2));

global.accessTokens = tokens.accessTokens;
global.refreshTokens = tokens.refreshTokens;
global.clientTokens = tokens.clientTokens;
global.kv = kv;

global.exchangeCodes = [];

let updateFound = false;

const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, "./package.json")).toString());
if (!packageJson) throw new Error("Failed to parse package.json");
const version = packageJson.version;

const checkUpdates = async () => {
    if (updateFound) return;

    try {
        const updateAvailable = await CheckForUpdate.checkForUpdate(version);
        if (updateAvailable) {
            updateFound = true;
        }
    } catch (err) {
        log.error("Failed to check for updates");
    }
};

checkUpdates();

setInterval(checkUpdates, 60000);

mongoose.set('strictQuery', true);

mongoose.connect(config.mongodb.database, () => {
    log.backend("Backend successfully connected to MongoDB (Database)!");
});

mongoose.connection.on("error", err => {
    log.error("MongoDB failed to connect, please make sure you have MongoDB installed and running.");
    throw err;
});

const rateLimitBypassPatterns = [
    /\/fortnite\/api\/game\/v2\/profile\/.*\/client\/GetMcpTimeForLogin/i,
    /\/account\/api\/oauth\/verify/i,
    /\/presence\/api\/v1\//i
];

app.use(rateLimit({
    windowMs: 0.5 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        const url = String(req.originalUrl || req.url || "");
        return rateLimitBypassPatterns.some((pattern) => pattern.test(url));
    }
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
    const url = req.url.toLowerCase();
    const method = req.method;
    
    if (url.includes("matchmak") || url.includes("ticket") || url.includes("session/find")) {
        const versionInfo = functions.GetVersionInfo(req);
        const userAgent = req.headers["user-agent"] || "unknown";
        log.debug(`[MM-GLOBAL] ${method} ${req.path} season=${versionInfo?.season} build=${versionInfo?.build} CL=${versionInfo?.CL} UA=${userAgent.substring(0, 60)}`);
    }
    
    next();
});

fs.readdirSync("./routes").forEach(fileName => {
    try {
        app.use(require(`./routes/${fileName}`));
    } catch (err) {
        log.error(`Routes Error: Failed to load ${fileName}`)
    }
});

fs.readdirSync("./Api").forEach(fileName => {
    try {
        app.use(require(`./Api/${fileName}`));
    } catch (err) {
        log.error(`Vindertech API Error: Failed to load ${fileName}`)
    }
});

app.get("/unknown", (req, res) => {
    const auth = String(req.headers["authorization"] || "").trim();
    const accountHint = auth.toLowerCase().startsWith("bearer ") ? "bearer-present" : "no-bearer";
    const userAgent = String(req.headers["user-agent"] || "-");
    log.debug(`[UNKNOWN] method=${req.method} url=${req.originalUrl} auth=${accountHint} ua=${userAgent}`);
    res.json({ msg: "ALPHA OGFN using Vindertech Backend - Made by Burlone" });
});

let server;
if (config.bEnableHTTPS) {
    server = httpsServer.listen(PORT, () => {
        log.backend(`Backend started listening on port ${PORT} (SSL Enabled)`);
        require("./xmpp/xmpp.js");
        if (config.discord.bUseDiscordBot === true) {
            require("./DiscordBot/index.js");
        }
        if (config.bUseAutoRotate === true) {
            require("./structs/autorotate.js");
        }
    }).on("error", async (err) => {
        if (err.code === "EADDRINUSE") {
            log.error(`Port ${PORT} is already in use!\nClosing in 3 seconds...`);
            await functions.sleep(3000);
            console.clear;
            process.exit(0);
            
        } else {
            throw err;
        }
    });
} else {
    server = app.listen(PORT, () => {
        log.backend(`Backend started listening on port ${PORT} (SSL Disabled)`);
        require("./xmpp/xmpp.js");
        if (config.discord.bUseDiscordBot === true) {
            require("./DiscordBot/index.js");
        }
        if (config.bUseAutoRotate === true) {
            require("./structs/autorotate.js");
        }
    }).on("error", async (err) => {
        if (err.code === "EADDRINUSE") {
            log.error(`Port ${PORT} is already in use!\nClosing in 3 seconds...`);
            await functions.sleep(3000);
            process.exit(0);
        } else {
            throw err;
        }
    });
}

if (config.bEnableAutoBackendRestart === true) {
    AutoBackendRestart.scheduleRestart(config.bRestartTime);
}

if (config.bEnableCalderaService === true) {
    const createCalderaService = require('./CalderaService/calderaservice.js');
    const calderaService = createCalderaService();

    let calderaHttpsOptions;
    if (config.bEnableHTTPS) {
        calderaHttpsOptions = {
            cert: fs.readFileSync(config.ssl.cert),
            ca: fs.existsSync(config.ssl.ca) ? fs.readFileSync(config.ssl.ca) : undefined,
            key: fs.readFileSync(config.ssl.key)
        };
    }

    if (config.bEnableHTTPS) {
        const calderaHttpsServer = https.createServer(calderaHttpsOptions, calderaService);
        
        if (!config.bGameVersion) {
            log.calderaservice("Please define a version in the config!")
            return;
        }

        calderaHttpsServer.listen(config.bCalderaServicePort, () => {
            log.calderaservice(`Caldera Service started listening on port ${config.bCalderaServicePort} (SSL Enabled)`);
        }).on("error", async (err) => {
            if (err.code === "EADDRINUSE") {
                log.calderaservice(`Caldera Service port ${config.bCalderaServicePort} is already in use!\nClosing in 3 seconds...`);
                await functions.sleep(3000);
                process.exit(1);
            } else {
                throw err;
            }
        });
    } else {
        if (!config.bGameVersion) {
            log.calderaservice("Please define a version in the config!")
            return;
        }

        calderaService.listen(config.bCalderaServicePort, () => {
            log.calderaservice(`Caldera Service started listening on port ${config.bCalderaServicePort} (SSL Disabled)`);
        }).on("error", async (err) => {
            if (err.code === "EADDRINUSE") {
                log.calderaservice(`Caldera Service port ${config.bCalderaServicePort} is already in use!\nClosing in 3 seconds...`);
                await functions.sleep(3000);
                process.exit(1);
            } else {
                throw err;
            }
        });
    }
}

if (config.Website.bUseWebsite === true) {
    const websiteApp = express();
    require('./Website/website.js')(websiteApp);

    let httpsOptions;
    if (config.bEnableHTTPS) {
        httpsOptions = {
            cert: fs.readFileSync(config.ssl.cert),
            ca: fs.existsSync(config.ssl.ca) ? fs.readFileSync(config.ssl.ca) : undefined,
            key: fs.readFileSync(config.ssl.key)
        };
    }
    if (config.bEnableHTTPS) {
        const httpsServer = https.createServer(httpsOptions, websiteApp);
        httpsServer.listen(config.Website.websiteport, () => {
            log.website(`Website started listening on port ${config.Website.websiteport} (SSL Enabled)`);
            log.website(`Website for Discord Auth is live at: \x1b[35m${config.Website.urlToLog}\x1b[35m`);
        }).on("error", async (err) => {
            if (err.code === "EADDRINUSE") {
                log.error(`Website port ${config.Website.websiteport} is already in use!\nClosing in 3 seconds...`);
                await functions.sleep(3000);
                process.exit(1);
            } else {
                throw err;
            }
        });
    } else {
        websiteApp.listen(config.Website.websiteport, () => {
            log.website(`Website started listening on port ${config.Website.websiteport} (SSL Disabled)`);
            log.website(`Website for Discord Auth is live at: \x1b[35m${config.Website.urlToLog}\x1b[35m`);
        }).on("error", async (err) => {
            if (err.code === "EADDRINUSE") {
                log.error(`Website port ${config.Website.websiteport} is already in use!\nClosing in 3 seconds...`);
                await functions.sleep(3000);
                process.exit(1);
            } else {
                throw err;
            }
        });
    }
}

app.use((req, res, next) => {
    const url = req.originalUrl;
    log.debug(`Missing endpoint: ${req.method} ${url} request port ${req.socket.localPort}`);
    if (req.url.includes("..")) {
        res.redirect("https://youtu.be/dQw4w9WgXcQ");
        return;
    }
    error.createError(
        "errors.com.epicgames.common.not_found", 
        "Sorry the resource you were trying to find could not be found", 
        undefined, 1004, undefined, 404, res
    );
});

function DateAddHours(pdate, number) {
    let date = pdate;
    date.setHours(date.getHours() + number);

    return date;
}

function waitForDiscordCommandsLoaded(timeoutMs = 20000) {
    return new Promise((resolve) => {
        if (config.discord?.bUseDiscordBot !== true) {
            resolve();
            return;
        }

        if (global.discordCommandsLoaded === true) {
            resolve();
            return;
        }

        let resolved = false;

        const finish = () => {
            if (resolved) return;
            resolved = true;
            process.off("discord:commandsLoaded", onLoaded);
            clearTimeout(timer);
            resolve();
        };

        const onLoaded = () => finish();
        const timer = setTimeout(() => finish(), timeoutMs);

        process.once("discord:commandsLoaded", onLoaded);
    });
}


(async () => {
    if (config.bUseAutoRotatev2 === true) {
        await waitForDiscordCommandsLoaded();
        if (config.bEnableRotatorPrompt) {
            const readline = require('readline');
            const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
            rl.question('Rotate the item shop now? (Y/N): ', (answer) => {
                if (answer.trim().toUpperCase() === 'Y') {
                    rotateshop();
                }
                rl.close();
            });
        } else {
            promptAfterStartup();
        }
    } else if (config.bUseAutoRotate === true) {
        setTimeout(rotateshop, milisecstillnextrotation());
    }
})();

module.exports = app;