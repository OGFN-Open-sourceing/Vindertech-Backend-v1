const { Client, Intents, MessageEmbed } = require("discord.js");
const client = new Client({ intents: [Intents.FLAGS.GUILDS, Intents.FLAGS.GUILD_MESSAGES, Intents.FLAGS.GUILD_MEMBERS, Intents.FLAGS.GUILD_BANS] });
const fs = require("fs");
const path = require("path");
const config = JSON.parse(fs.readFileSync("./Config/config.json").toString());
const log = require("../structs/log.js");
const Users = require("../model/user.js");

client.once("ready", async () =>  { //here this {  was there
    log.bot("BOT: Renegade Raider(OG) is online!");

    if (config.bEnableBackendStatus) {
        if (!config.bBackendStatusChannelId || config.bBackendStatusChannelId.trim() === "") {
            log.error("The channel ID has not been set in config.json for bEnableBackendStatus.");
        } else {
            const channel = client.channels.cache.get(config.bBackendStatusChannelId);
            if (!channel) {
                log.error(`Cannot find the channel with ID ${config.bBackendStatusChannelId}`);
            } else {
                const embed = new MessageEmbed()
                     .setTitle("ALPHA ONLINE!")
                     .setDescription("ALPHA ONLINE!(Backend is now online! \n- **Backend official source page:** [***Link to the github***](<https://github.com/Project-Reload>)")
                     .setColor("GREEN")
                     .setThumbnail("https://i.imgur.com/r99pQs4.jpeg")
                     .setFooter({
                     text: "Alpha OG Fortnite Hosting",
                     iconURL: "https://i.imgur.com/yyAidqy.png",
                    })
                    .setTimestamp();

                channel.send({ embeds: [embed] }).catch(err => {
                    log.error(err);
                });

                const embed2 = new MessageEmbed()
                     .setTitle("WEBSITE!")
                     .setDescription(`Website for Discord Auth is online! \nLink: ${config.Website.urlToLog}`)
                     .setColor("GREEN")
                     .setThumbnail("https://i.imgur.com/r99pQs4.jpeg")
                     .setFooter({
                     text: "Alpha OG Fortnite Hosting",
                     iconURL: "https://i.imgur.com/yyAidqy.png",
                    })
                    .setTimestamp();

                channel.send({ embeds: [embed2] }).catch(err => {
                    log.error(err);
                });
            }
        }
    }

    if (config.discord.bEnableInGamePlayerCount) {
        function updateBotStatus() {
            if (global.Clients && Array.isArray(global.Clients)) {
                client.user.setActivity(`${global.Clients.length} client(s)`, { type: "WATCHING" });
            }
        }

        updateBotStatus();
        setInterval(updateBotStatus, 10000);
    }

    global.discordCommandsLoaded = false;

    const loadCommands = (dir, commandArray = []) => {
        fs.readdirSync(dir).forEach(file => {
            const filePath = path.join(dir, file);

            if (fs.lstatSync(filePath).isDirectory()) {
                loadCommands(filePath, commandArray);
            } else if (file.endsWith(".js")) {
                const command = require(filePath);
                if (command.commandInfo) {
                    commandArray.push(command.commandInfo);
                }
            }
        });

        return commandArray;
    };

    try {
        const commandData = loadCommands(path.join(__dirname, "commands"));

        log.debug("🧹 Syncing slash commands...");

        await client.application.commands.set(commandData);
        if (config.bEnableDebugLogs)
        {
        log.debug(`✅ Loaded ${commandData.length} commands successfully.`);
        }
        else if (!config.bEnableDebugLogs)
        {
        log.bot(`✅ Loaded ${commandData.length} commands successfully.`);
        }

        global.discordCommandsLoaded = true;
        process.emit("discord:commandsLoaded");
    } catch (err) {
        console.error(err);
    }
});

client.on("interactionCreate", async interaction => {
    if (!interaction.isApplicationCommand()) return;

    const executeCommand = (dir, commandName) => {
        const commandPath = path.join(dir, commandName + ".js");
        if (fs.existsSync(commandPath)) {
            require(commandPath).execute(interaction);
            return true;
        }

        const subdirectories = fs.readdirSync(dir)
            .filter(subdir => fs.lstatSync(path.join(dir, subdir)).isDirectory());

        for (const subdir of subdirectories) {
            if (executeCommand(path.join(dir, subdir), commandName)) {
                return true;
            }
        }

        return false;
    };

    executeCommand(path.join(__dirname, "commands"), interaction.commandName);
});

client.on("guildBanAdd", async (ban) => {
    if (!config.bEnableCrossBans) 
        return;

    const memberBan = await ban.fetch();

    if (memberBan.user.bot)
        return;

    const userData = await Users.findOne({ discordId: memberBan.user.id });

    if (userData && userData.banned !== true) {
        await userData.updateOne({ $set: { banned: true } });

        let refreshToken = global.refreshTokens.findIndex(i => i.accountId == userData.accountId);

        if (refreshToken != -1)
            global.refreshTokens.splice(refreshToken, 1);

        let accessToken = global.accessTokens.findIndex(i => i.accountId == userData.accountId);

        if (accessToken != -1) {
            global.accessTokens.splice(accessToken, 1);
            let xmppClient = global.Clients.find(client => client.accountId == userData.accountId);
            if (xmppClient)
                xmppClient.client.close();
        }

        if (accessToken != -1 || refreshToken != -1) {
            await functions.UpdateTokens();
        }

        log.debug(`user ${memberBan.user.username} (ID: ${memberBan.user.id}) was banned on the discord and also in the game (Cross Ban active).`);
    }
});

client.on("guildBanRemove", async (ban) => {
    if (!config.bEnableCrossBans) 
        return;

    if (ban.user.bot)
        return;

    const userData = await Users.findOne({ discordId: ban.user.id });
    
    if (userData && userData.banned === true) {
        await userData.updateOne({ $set: { banned: false } });

        log.debug(`User ${ban.user.username} (ID: ${ban.user.id}) is now unbanned.`);
    }
});

//AntiCrash System
client.on("error", (err) => {
    console.log("Discord API Error:", err);
});
  
process.on("unhandledRejection", (reason, p) => {
    console.log("Unhandled promise rejection:", reason, p);
});
  
process.on("uncaughtException", (err, origin) => {
    console.log("Uncaught Exception:", err, origin);
});
  
process.on("uncaughtExceptionMonitor", (err, origin) => {
    console.log("Uncaught Exception Monitor:", err, origin);
});

client.login(config.discord.bot_token);