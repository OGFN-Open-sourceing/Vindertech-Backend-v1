const fs = require("fs");
const config = JSON.parse(fs.readFileSync("./Config/config.json").toString());

function getTimestamp() {
    const now = new Date();
    const date = now.toLocaleDateString('en-US');
    const time = now.toLocaleTimeString();
    
    return `${date} ${time}`; 
}

function formatLog(prefixColor, prefix, ...args) {
    let msg = args.join(" ");
    let formattedMessage = `${prefixColor}[${getTimestamp()}] ${prefix}\x1b[0m: ${msg}`;
    console.log(formattedMessage);
}

function backend(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[32m", "Vindertech Backend Log", ...args);
    } else {
        console.log(`\x1b[32mVindertech Backend Log\x1b[0m: ${msg}`);
    }
}

function bot(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[33m", "Vindertech Bot Log", ...args);
    } else {
        console.log(`\x1b[33mVindertech Bot Log\x1b[0m: ${msg}`);
    }
}

function xmpp(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[34m", "Vindertech Xmpp Log", ...args);
    } else {
        console.log(`\x1b[34mVindertech Xmpp Log\x1b[0m: ${msg}`);
    }
}

function error(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[31m", "Vindertech Error Log", ...args);
    } else {
        console.log(`\x1b[31mVindertech Error Log\x1b[0m: ${msg}`);
    }
}

function debug(...args) {
    if (config.bEnableDebugLogs) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[35m", "Vindertech Debug Log", ...args);
        } else {
            console.log(`\x1b[35mVindertech Debug Log\x1b[0m: ${msg}`);
        }
    }
}
// New arena log function
function ArenaLog(...args) {
    if (config.bArenaLogs) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[35m", "Arena", ...args);
        } else {
            console.log(`\x1b[35mArena log\x1b[0m: ${msg}`);
        }
    }
}
// for account related arena logs and account id  yk  the stuff that is related to the user  type shi
function ArenaManagerLog(...args) {
    if (config.bArenaLogs) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[35m", "Arena Manager log", ...args);
        } else {
            console.log(`\x1b[35mArena Manager log\x1b[0m: ${msg}`);
        }
    }
}

function ArenaHypeLog(...args) {
    if (config.bArenaLogs) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[35m", "Arena Hype log", ...args);
        } else {
            console.log(`\x1b[35mArena Hype log\x1b[0m: ${msg}`);
        }
    }
}


// end of new arena log function

function website(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[36m", "Vindertech Website Log", ...args);
    } else {
        console.log(`\x1b[36mVindertech Website Log\x1b[0m: ${msg}`);
    }
}

// V1
function AutoRotation(...args) {
    if (config.bEnableAutoRotateDebugLogs) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[36m", "Vindertech AutoRotation Debug Log", ...args);
        } else {
            console.log(`\x1b[36mVindertech AutoRotation Debug Log\x1b[0m: ${msg}`);
        }
    }
}

// V2 rotator
function AutoRotationV2(...args) {
    if (config.bEnableAutoRotateDebugLogs) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[36m", "Vindertech AutoRotationV2 Debug Log", ...args);
        } else {
            console.log(`\x1b[36mVindertech AutoRotationV2 Debug Log\x1b[0m: ${msg}`);
        }
    }
}

function DiscordCommand(...args) {
    //if (config.bE) {
        let msg = args.join(" ");
        if (config.bEnableFormattedLogs) {
            formatLog("\x1b[36m", "Vindertech DiscordBot Log", ...args);
        } else {
            console.log(`\x1b[36mVindertech DiscordBot Log\x1b[0m: ${msg}`);
        }
    //}
}

function checkforupdate(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[33m", "Vindertech Update Log", ...args);
    } else {
        console.log(`\x1b[33mVindertech Update Log\x1b[0m: ${msg}`);
    }
}

function autobackendrestart(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[92m", "Vindertech Auto Backend Restart Log", ...args);
    } else {
        console.log(`\x1b[92mVindertech Auto Backend Restart\x1b[0m: ${msg}`);
    }
}

function calderaservice(...args) {
    let msg = args.join(" ");
    if (config.bEnableFormattedLogs) {
        formatLog("\x1b[91m", "Caldera Service Log", ...args);
    } else {
        console.log(`\x1b[91mCaldera Service\x1b[0m: ${msg}`);
    }
}

module.exports = {
    backend,
    bot,
    xmpp,
    error,
    debug,

    ArenaLog, // Added arena log function
    ArenaManagerLog,
    ArenaHypeLog,

    website,

    AutoRotation,
    AutoRotationV2, // V2

    DiscordCommand,
    checkforupdate,
    autobackendrestart,
    calderaservice
};