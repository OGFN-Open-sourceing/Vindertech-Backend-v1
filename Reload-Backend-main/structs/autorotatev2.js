const axios = require("axios");
const fs = require("fs");
const path = require("path");
const readline = require("readline");
const config = require("../Config/config.json");
const log = require("./log.js");

const {
    bUseAutoRotatev2,
    bEnableAutoRotateDebugLogs,
    bEnableDiscordWebhook,
    bItemShopWebhook,
    bExcludedItems,
    bDailyItemsAmount,
    bFeaturedItemsAmount,
    bChapterlimit,
    bSeasonlimit
} = config;

const fortniteapi = "https://fortnite-api.com/v2/cosmetics/br";
const catalogcfg = path.join(__dirname, "..", "Config", "catalog_config.json");

function debug(msg) {
    if (bEnableAutoRotateDebugLogs) log.AutoRotationV2(`${msg}`);
}

const priceTable = {
    outfit: {
        legendary: 2000, epic: 1500, rare: 1200, uncommon: 800,
        marvel: 4000, starwars: 4001, icon: 4002, gaminglegends: 4003,
        frozen: 4004, dark: 4005, lava: 4006, shadow: 4007, slurp: 4008
    },
    backpack: {
        legendary: 2000, epic: 1500, rare: 1200, uncommon: 200,
        marvel: 4000, starwars: 4001, icon: 4002, gaminglegends: 4003,
        frozen: 4004, dark: 4005, lava: 4006, shadow: 4007, slurp: 4008
    },
    pickaxe: {
        legendary: 2000, epic: 1200, rare: 800, uncommon: 500,
        marvel: 4000, starwars: 4001, icon: 4002, gaminglegends: 4003,
        frozen: 4004, dark: 4005, lava: 4006, shadow: 4007, slurp: 4008
    },
    glider: {
        legendary: 2000, epic: 1200, rare: 800, uncommon: 500,
        marvel: 4000, starwars: 4001, icon: 4002, gaminglegends: 4003,
        frozen: 4004, dark: 4005, lava: 4006, shadow: 4007, slurp: 4008
    },
    wrap: {
        legendary: 700, epic: 500, rare: 500, uncommon: 300,
        marvel: 4000, starwars: 4001, icon: 4002, gaminglegends: 4003,
        frozen: 4004, dark: 4005, lava: 4006, shadow: 4007, slurp: 4008
    },
    emote: {
        legendary: 2000, epic: 800, rare: 500, uncommon: 200,
        marvel: 4000, starwars: 4001, icon: 4002, gaminglegends: 4003,
        frozen: 4004, dark: 4005, lava: 4006, shadow: 4007, slurp: 4008
    },

    // zero-priced stuff (by default cuz why not bru)
    loadingscreen: { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
    MusicPack:     { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
    spray:         { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
    emoji:         { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
    toy:           { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
    banner:        { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
    contrail:      { legendary: 0, epic: 0, rare: 0, uncommon: 0 },
};

function resolveChapterFromSeason(season) {
    if (season <= 10) return 1;
    if (season <= 18) return 2;
    if (season <= 22) return 3;
    if (season <= 27) return 4;
    if (season <= 30) return 5;
    return null;
}

function isSeasonAllowed(apiChapter, apiSeason) {
    let chapter = parseInt(apiChapter, 10) || 0;
    let season = apiSeason;

    if (season === "X" /*|| season === "OG"*/) season = 10;
    season = parseInt(season, 10);
    if (!season || season > 30) return false;

/*
   // s27 maybe?
    if (season === "OG") season = 27;
    season = parseInt(season, 27);
    if (!season || season > 30) return false;
 */


    const chapterLimit = parseInt(bChapterlimit, 10);
    const seasonLimit = parseInt(bSeasonlimit, 10);

    if (chapterLimit > 0 && seasonLimit > 0) {
        if (chapterLimit === 1 && season > 10) return false;
        return chapter === chapterLimit && season <= seasonLimit;
    }

    const resolvedChapter = resolveChapterFromSeason(season);
    return chapter === resolvedChapter;
}

async function fetchitems() {
    try {
        debug("Fetching cosmetics from API...");
        const res = await axios.get(fortniteapi);
        const items = res.data?.data || [];

        return items.filter(item => {
            if (!item.introduction) return false;
            if (bExcludedItems?.includes(item.id)) return false;

            const chapter = parseInt(item.introduction.chapter, 10) || 0;
            let season = item.introduction.season;

            if (season === "X" || season === "OG") season = 10;

            if (!isSeasonAllowed(chapter, season)) return false;

            return item.rarity?.displayValue?.toLowerCase() !== "common";
        });
    } catch (err) {
        log.error("Error fetching cosmetics:", err.message);
        return [];
    }
}

function pickRandomItems(items, count) {
    return items.sort(() => 0.5 - Math.random()).slice(0, count);
}

function formatitemgrantsyk(item) {
    const typeMap = {
        outfit: "AthenaCharacter",
        backpack: "AthenaBackpack",
        pickaxe: "AthenaPickaxe",
        glider: "AthenaGlider",
        contrail: "AthenaSkyDiveContrail",
        wrap: "AthenaItemWrap",
        loadingscreen: "AthenaLoadingScreen",
        MusicPack: "AthenaMusicPack",
        banner: "HomebaseBannerIcon",

        // shared dance type
        emote: "AthenaDance",
        emoji: "AthenaDance",
        spray: "AthenaDance",
        toy: "AthenaDance",
    };

    const typeKey = item.type?.value?.toLowerCase();
    const grantType = typeMap[typeKey] || `Athena${item.type?.value}`;

    return [`${grantType}:${item.id}`];
}

function getItemPrice(item) {
    const type = item.type?.value?.toLowerCase();
    const rarity = item.rarity?.value?.toLowerCase();
    if (!type || !rarity) return 0;
    return priceTable[type]?.[rarity] ?? 4000; // fallback to 4000 if missing
}

function formatRarity(item) {
    const rarity = item.rarity?.value?.toLowerCase() || "unknown";
    const series = item.series ? String(item.series).toLowerCase() : null;

    const seriesMap = {
        marvel: "Marvel Series",
        starwars: "Star Wars Series",
        icon: "Icon Series",
        gaminglegends: "Gaming Legends Series",
        frozen: "Frozen Series",
        dark: "Dark Series",
        lava: "Lava Series",
        shadow: "Shadow Series",
        slurp: "Slurp Series"
    };

    if (series && seriesMap[series]) {
        return `**${seriesMap[series]}**`;
    }

    return `**${rarity.charAt(0).toUpperCase() + rarity.slice(1)}**`;
}






function updatecfgomg(daily, featured) {
    const catalog = { "//": "BR Item Shop Config" };

    daily.forEach((item, i) => {
        catalog[`daily${i + 1}`] = {
            itemGrants: formatitemgrantsyk(item),
            price: getItemPrice(item)
        };
    });

    featured.forEach((item, i) => {
        catalog[`featured${i + 1}`] = {
            itemGrants: formatitemgrantsyk(item),
            price: getItemPrice(item)
        };
    });

    fs.writeFileSync(catalogcfg, JSON.stringify(catalog, null, 2));
    log.AutoRotationV2("Item shop rotated.");
    if (!config.bEnableAutoRotateDebugLogs) console.log("Item shop rotated.");
}

async function discordpost(shop) {
    if (!bEnableDiscordWebhook) return;

    const roleId = ""; // your notify role

    function formatIntro(item) {
        let season = item.introduction?.season || "?";
        let chapter = item.introduction?.chapter || "?";
        if (season === "X" || season === "OG") season = "X";
        if (!chapter) chapter = resolveChapterFromSeason(parseInt(season, 10)) || "?";
        return `Introduced in: Season ${season} (Chapter ${chapter})`;
    }

    function formatType(item) {
        return `Cosmetic type: ${item.type?.displayValue || "Unknown"}`;
    }

    const embeds = [{
        title: "Alpha Item Shop",
        description: "Shop rotated after backend startup by the admin.",
        color: 0x00c0ff
    }];

    shop.featured.forEach((item, index) => {
        embeds.push({
            title: `[Featured ${index + 1}] ${item.name || "Unknown"}`,
            description: `${formatIntro(item)}\n${formatType(item)}\nRarity: ${formatRarity(item)}\n\nPrice: **${getItemPrice(item)} V-Bucks**`,
            color: 0x808080,
            thumbnail: { url: item.images?.smallIcon || item.images?.icon || 'https://via.placeholder.com/150' }
        });
    });

    shop.daily.forEach((item, index) => {
        embeds.push({
            title: `[Daily ${index + 1}] ${item.name || "Unknown"}`,
            description: `${formatIntro(item)}\n${formatType(item)}\nRarity: ${formatRarity(item)}\n\nPrice: **${getItemPrice(item)} V-Bucks**`,
            color: 0xc0c0c0,
            thumbnail: { url: item.images?.smallIcon || item.images?.icon || 'https://via.placeholder.com/150' }
        });
    });

    embeds.push({
        title: "💡 Note",
        description: `**"** *These items are cosmetic only and have no gameplay impact.* **"** \n— In-Game Description \n\n Notify: <@&${roleId}>`,
        color: 0x3498db,
        footer: { text: "Alpha Item Shop" },
        timestamp: new Date()
    });

    const chunkSize = 10;
    for (let i = 0; i < embeds.length; i += chunkSize) {
        const embedChunk = embeds.slice(i, i + chunkSize);
        try {
            const res = await axios.post(bItemShopWebhook, { embeds: embedChunk });
            log.AutoRotationV2(`Discord webhook sent | Status ${res.status}`);
        } catch (err) {
            log.error("Discord webhook error:", JSON.stringify(err.response?.data || err.message, null, 2));
        }
    }
}

async function rotateShopOnce() {
    if (!bUseAutoRotatev2) {
        log.AutoRotationV2("AutoRotate disabled. Skipping.");
        return;
    }

    const cosmetics = await fetchitems();
    if (!cosmetics.length) {
        log.error("No cosmetics available after filtering!");
        return;
    }

    const daily = pickRandomItems(cosmetics, bDailyItemsAmount);
    const featured = pickRandomItems(cosmetics, bFeaturedItemsAmount);

    updatecfgomg(daily, featured);
    await discordpost({ daily, featured });

    log.AutoRotationV2("AutoRotate completed.");
}

function promptAfterStartup() {
    const timeoutMinutes = parseInt(config.bSayNoOnInactivity, 10) || 5;
    const timeoutMs = timeoutMinutes * 60 * 1000;

    setTimeout(() => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        let timedOut = false;

        const timer = setTimeout(() => {
            timedOut = true;
            rl.close();
            log.AutoRotationV2(`\nNo response received in ${timeoutMinutes} minute(s). Skipping shop rotation.`);
        }, timeoutMs);

        rl.question("\x1b[36mVindertech AutoRotateV2 log\x1b[0m: Rotate the item shop now? (y/n): ", async answer => {
            clearTimeout(timer);
            rl.close();

            if (timedOut) return;

            if (answer.toLowerCase() === "y") {
                await rotateShopOnce();
            } else {
                log.AutoRotationV2("Item shop rotation skipped by user.\n");
            }
        });
    }, 3000); // delay to let backend finish startup logs
}

module.exports = {promptAfterStartup};