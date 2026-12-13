const XMLBuilder = require("xmlbuilder");
const uuid = require("uuid");
const bcrypt = require("bcrypt");
const fs = require("fs");
const crypto = require("crypto");
const path = require("path");

const User = require("../model/user.js");
const Profile = require("../model/profiles.js");
const profileManager = require("./profile.js");
const Friends = require("../model/friends.js");
const SaCCodes = require("../model/saccodes.js");
const Arena = require("../model/arena.js"); ///  ???
const { userInfo } = require("os");
const { config } = require("dotenv");

async function sleep(ms) {
    await new Promise((resolve, reject) => {
        setTimeout(resolve, ms);
    })
}

function GetVersionInfo(req) {
    let memory = {
        season: 0,
        build: 0.0,
        CL: "0",
        lobby: ""
    }

    if (req.headers["user-agent"]) {
        let CL = "";

        try {
            let BuildID = req.headers["user-agent"].split("-")[3].split(",")[0];

            if (!Number.isNaN(Number(BuildID))) CL = BuildID;
            else {
                BuildID = req.headers["user-agent"].split("-")[3].split(" ")[0];

                if (!Number.isNaN(Number(BuildID))) CL = BuildID;
            }
        } catch {
            try {
                let BuildID = req.headers["user-agent"].split("-")[1].split("+")[0];

                if (!Number.isNaN(Number(BuildID))) CL = BuildID;
            } catch {}
        }

        try {
            let Build = req.headers["user-agent"].split("Release-")[1].split("-")[0];

            if (Build.split(".").length == 3) {
                let Value = Build.split(".");
                Build = Value[0] + "." + Value[1] + Value[2];
            }

            memory.season = Number(Build.split(".")[0]);
            memory.build = Number(Build);
            memory.CL = CL;
            memory.lobby = `LobbySeason${memory.season}`;

            if (Number.isNaN(memory.season)) throw new Error();
        } catch {
            if (Number(memory.CL) < 3724489) {
                memory.season = 0;
                memory.build = 0.0;
                memory.CL = CL;
                memory.lobby = "LobbySeason0";
            } else if (Number(memory.CL) <= 3790078) {
                memory.season = 1;
                memory.build = 1.0;
                memory.CL = CL;
                memory.lobby = "LobbySeason1";
                ///memory.lobby = "LobbyHalloweenDecor"
            } else {
                memory.season = 2;
                memory.build = 2.0;
                memory.CL = CL;
                //memory.lobby = "LobbyWinterDecor"; // winter lobby
                memory.lobby = "LobbyHalloweenDecor"; // halloween lobby
            }
            /* we need s3 adn s4 here! */
        }
    }

    return memory;
}

function shouldInjectCompetitivePlaylists(memory) {
    return memory.season >= 27 || memory.build >= 24.40;
}

function ensurePlaylistEntry(playlists, playlistName, image, displayName, description) {
    const normalizedName = String(playlistName).toLowerCase();
    const exists = playlists.some((entry) => String(entry?.playlist_name || "").toLowerCase() === normalizedName);

    if (exists) {
        return;
    }

    const playlistEntry = {
        image,
        playlist_name: playlistName,
        _type: "FortPlaylistInfo"
    };

    if (displayName) playlistEntry.display_name = displayName;
    if (description) playlistEntry.description = description;

    playlists.push(playlistEntry);
}

function injectCompetitivePlaylists(contentpages, memory) {
    if (!shouldInjectCompetitivePlaylists(memory)) {
        return;
    }

    const playlists = contentpages?.playlistinformation?.playlist_info?.playlists;
    if (!Array.isArray(playlists)) {
        return;
    }

    const competitiveImage = "https://cdn2.unrealengine.com/Fortnite/fortnite-game/playlisttiles/BR04_LTM_SoloShowdown-1024x512-0f522b0881adebfe241c6527f03c9140f70b88a7.png";

    ensurePlaylistEntry(playlists, "Playlist_Comp_Solo", competitiveImage, "Arena Solo", "Ranked Arena Solo playlist.");
    ensurePlaylistEntry(playlists, "Playlist_ShowdownAlt_Solo", competitiveImage, "Arena Showdown Solo", "Arena Showdown Solo playlist.");
    ensurePlaylistEntry(playlists, "Playlist_Showdown_Solo", competitiveImage, "Tournament Solo", "Tournament Solo playlist.");
    ensurePlaylistEntry(playlists, "Playlist_Showdown_Duos", competitiveImage, "Tournament Duos", "Tournament Duos playlist.");
    ensurePlaylistEntry(playlists, "Playlist_Showdown_Trios", competitiveImage, "Tournament Trios", "Tournament Trios playlist.");
}

function getContentPages(req) {
    const memory = GetVersionInfo(req);

    const contentpages = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "responses", "contentpages.json")).toString());

    let Language = "en";

    try {
        if (req.headers["accept-language"]) {
            if (req.headers["accept-language"].includes("-") && req.headers["accept-language"] != "es-419") {
                Language = req.headers["accept-language"].split("-")[0];
            } else {
                Language = req.headers["accept-language"];
            }
        }
    } catch {}

    const modes = ["saveTheWorldUnowned", "battleRoyale", "creative", "saveTheWorld"];
    const news = ["savetheworldnews", "battleroyalenews","creativenews"];


    try {
        modes.forEach(mode => {
            contentpages.subgameselectdata[mode].message.title = contentpages.subgameselectdata[mode].message.title[Language]
            contentpages.subgameselectdata[mode].message.body = contentpages.subgameselectdata[mode].message.body[Language]
        })
    } catch {}

    try {
        if (memory.build < 5.30) { 
            news.forEach(mode => {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages[mode].news.messages[0].image = "https://cdn.discordapp.com/attachments/927739901540188200/930879507496308736/discord.png";
                contentpages[mode].news.messages[1].image = "https://i.imgur.com/ImIwpRm.png";
            });
        }
    } catch {}

    try {
        if (memory.season == 1)
        {
            if (memory.build == 1.10) {
            memory.lobby = "LobbyHalloweenDecor" 
            
            }
        }
        if (memory.season == 2)
        {
            if (memory.build == 2.42 || memory.build == 2.5) {
            memory.lobby = "LobbyHalloweenDecor" 
            
            }
        }
        if (memory.season == 3)
        {
            if (memory.build == 3.1 || memory.build == 3.3) {
            memory.lobby = "LobbyHalloweenDecor" 
            
            }
        }
        contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = `season${memory.season}`;
        contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].stage = `season${memory.season}`;




        if (memory.season == 10) {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "seasonx";  //seasonx
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].stage = "blackmonday";  // blackmonday
            
            
        }

        if (memory.build == 11.31 || memory.build == 11.40) {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "Winter19";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].stage = "Winter19";
        }

        // Chapter 3 Season 1
        if (memory.build == 19.01) {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "winter2021";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn.discordapp.com/attachments/927739901540188200/930880158167085116/t-bp19-lobby-xmas-2048x1024-f85d2684b4af.png";
            contentpages.subgameinfo.battleroyale.image = "https://cdn.discordapp.com/attachments/927739901540188200/930880421514846268/19br-wf-subgame-select-512x1024-16d8bb0f218f.jpg";
            contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
        }

        // Chapter 3 Season 2
        if (memory.season == 20) {
            if (memory.build == 20.40) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-bp20-40-armadillo-glowup-lobby-2048x2048-2048x2048-3b83b887cc7f.jpg"
            } else {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-bp20-lobby-2048x1024-d89eb522746c.png";
            }
        }

        // Chapter 3 Season 3
        if (memory.season == 21) {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
           
             
             if (memory.build == 21.00) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                 contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/s21-lobby-background-2048x1024-2e7112b25dc3.jpg"
            }

            if (memory.build == 21.10) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2110";
            }
            if (memory.build == 21.30) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/nss-lobbybackground-2048x1024-f74a14565061.jpg"
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2130";
            }
        }

        // Chapter 3 Season 4
        if (memory.season == 22) {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-bp22-lobby-square-2048x2048-2048x2048-e4e90c6e8018.jpg"
        }

        // Chapter 4 Season 1
        if (memory.season == 23) {
            if (memory.build == 23.10) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-bp23-winterfest-lobby-square-2048x2048-2048x2048-277a476e5ca6.png"
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
            } else {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-bp23-lobby-2048x1024-2048x1024-26f2c1b27f63.png";
            }
        }

        // Chapter 4 Season 2
        if (memory.season == 24) {
                if (memory.build == 24.00)
                {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-ch4s2-bp-lobby-4096x2048-edde08d15f7e.jpg"
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
                }
                if (memory.build == 24.01)
                {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-ch4s2-bp-lobby-4096x2048-edde08d15f7e.jpg"
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
                }
                if (memory.build == 24.20)
                {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris"; ///https://i.imgur.com/EBwPMEd.png | https://i.imgur.com/o6zQNSZ.jpeg | https://cdn2.unrealengine.com/t-ch4s2-bp-lobby-4096x2048-edde08d15f7e.jpg
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-ch4s2-bp-lobby-4096x2048-edde08d15f7e.jpg"
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
                }
                if (memory.build == 24.30)
                {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/ch4s2-lobbyupdate-4-20-2022-lifted-copy-3840x2160-d3a138f5f9e7.jpg";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].backgroundimage = "https://cdn2.unrealengine.com/ch4s2-lobbyupdate-4-20-2022-lifted-copy-3840x2160-d3a138f5f9e7.jpg";
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
                }
                if (memory.build == 24.40)
                {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/ch4s2-lobbyupdate-4-20-2022-lifted-copy-3840x2160-d3a138f5f9e7.jpg";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[1].backgroundimage = "https://cdn2.unrealengine.com/ch4s2-lobbyupdate-4-20-2022-lifted-copy-3840x2160-d3a138f5f9e7.jpg";
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
                }
        }

        // Chapter 4 Season 3
        if (memory.season == 25) {
            if (memory.build==25.00)
            {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/s25-lobby-4k-4096x2048-4a832928e11f.jpg"
            }
            
           if (memory.build == 25.10)
            {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2510";
               // contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/fn-shop-ch4s3-04-1920x1080-785ce1d90213.png"
            }

            if (memory.build == 25.11) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-s25-14dos-lobby-4096x2048-2be24969eee3.jpg"
            }

            if (memory.build == 25.20) 
            {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-s25-14dos-lobby-4096x2048-2be24969eee3.jpg"
            }
            if (memory.build == 25.30) 
            {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/t-s25-14dos-lobby-4096x2048-2be24969eee3.jpg"
            }

        }

        // Capter 4 Season 4
        if (memory.season == 26) {

            if (memory.build == 26.00) {
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season26";
            }
            if (memory.build == 26.10) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season26";
            }
            if (memory.build == 26.20) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season26";
            }

            // 26.30-CL-28509302:
            if (memory.build == 26.30 && memory.CL == 28509302) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/s26-lobby-timemachine-final-2560x1440-a3ce0018e3fa.jpg"
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2630";

            }

            // 26.30-CL-28688692:
            if (memory.build == 26.30 && memory.CL == 28688692) {
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/s26-lobby-timemachine-final-2560x1440-a3ce0018e3fa.jpg"
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2630";
                contentpages.specialoffervideo.bSpecialOfferEnabled = "true";
                
            }
        }

        // Chapter 4 Season OG / Ch4 S5
        if (memory.season == 27) {

            /*  // maybe need to add more builds here like since s27 has 3 versions and all the same shit kinda :)
            if (memory.season == 27.00){
            
            }
            if (memory.season == 27.10){
            
            }
            if (memory.season == 27.11){
        
            }
            */

            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
            contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "rufus";
        }

        // Chapter 5 Season 1
        if (memory.season == 28) {
        

            if (memory.build == 28.00 && memory.CL == 29915848) {
        
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/ch5s1-lobbybg-3640x2048-0974e0c3333c.jpg"
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2800";
            }

            if (memory.build == 28.01) {
               
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/winterfest2023-lobby-2048x1024-a8853c3a6f59.jpg"
                //contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "winterfest2023"; // maybe
                //contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2801";  // maybe bru
            }

            if (memory.build == 28.10) {
        
            }
        
            if (memory.build == 28.20) {

                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/s28-tmnt-lobby-4096x2048-e6c06a310c05.jpg"
                //contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "tmnt"; // maybe
                //contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2820";
            }

            if (memory.build == 28.30 && memory.CL == 31511038) {
        
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/ch5s1-lobbybg-3640x2048-0974e0c3333c.jpg"
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "season2800";
            }
        
        }

        // Chapter 5 Season 2
        if (memory.season == 29) {
            
            // 29.00-CL-32116959:
            if (memory.build == 29.00 && memory.CL == 32116959) {
            
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/br-lobby-ch5s2-4096x2304-a0879ccdaafc.jpg"
            }

            if (memory.build == 29.40) {

                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/mkart-2940-sw-fnbr-lobby-3840x2160-4f1f1486a54a.jpg"
            }

        }

        /*
        // Chapter 5 Season 3 (fuck this i will not add ut skiddas)
        if (memory.season == 30) {
            
           
            if (memory.build == 30.00 && memory.CL == 33962396) {
            

                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].stage = "defaultnotris";
                contentpages.dynamicbackgrounds.backgrounds.backgrounds[0].backgroundimage = "https://cdn2.unrealengine.com/lobby-br-c5s3-4096x2048-7a9c78cb7b9a.jpg"

            }

        }*/


    } catch {}

    injectCompetitivePlaylists(contentpages, memory);

    return contentpages;
}

if (config.bFormatV2)
{

function getItemShop() {
    const catalog = JSON.parse(JSON.stringify(require("../responses/catalog.json")));
    const CatalogConfig = require("../Config/catalog_config.json");

    try {
        for (var value in CatalogConfig) {
            if (Array.isArray(CatalogConfig[value].itemGrants)) {
                if (CatalogConfig[value].itemGrants.length != 0) {
                    const CatalogEntry = {"devName":"","offerId":"","fulfillmentIds":[],"dailyLimit":-1,"weeklyLimit":-1,"monthlyLimit":-1,"categories":[],"prices":[{"currencyType":"MtxCurrency","currencySubType":"","regularPrice":0,"finalPrice":0,"saleExpiration":"9999-12-02T01:12:00Z","basePrice":0}],"meta":{"SectionId":"Featured","LayoutId":"LawinServer.99","TileSize":"Small","AnalyticOfferGroupId":"LawinServer/Attitude8","FirstSeen":"2/2/2020","inDate":"2018-04-30T00:00:00.000Z","outDate":"9999-12-31T23:59:59.999Z","color1":"#50C878","color2":"#1B5E20","textBackgroundColor":"#0D3D0D"},"matchFilter":"","filterWeight":0,"appStoreId":[],"requirements":[],"offerType":"StaticPrice","giftInfo":{"bIsEnabled":false,"forcedGiftBoxTemplateId":"","purchaseRequirements":[],"giftRecordIds":[]},"refundable":true,"metaInfo":[{"key":"SectionId","value":"Featured"},{"key":"LayoutId","value":"LawinServer.99"},{"key":"TileSize","value":"Small"},{"key":"AnalyticOfferGroupId","value":"LawinServer/Attitude8"},{"key":"FirstSeen","value":"2/2/2020"},{"key":"inDate","value":"2018-04-30T00:00:00.000Z"},{"key":"outDate","value":"9999-12-31T23:59:59.999Z"},{"key":"color1","value":"#50C878"},{"key":"color2","value":"#1B5E20"},{"key":"textBackgroundColor","value":"#0D3D0D"}],"displayAssetPath":"","itemGrants":[],"sortPriority":0,"catalogGroupPriority":0};

                    if (value.toLowerCase().startsWith("daily")) {
                        catalog.storefronts.forEach((storefront, i) => {
                            if (storefront.name == "BRDailyStorefront") {
                                CatalogEntry.requirements = [];
                                CatalogEntry.itemGrants = [];

                                for (var x in CatalogConfig[value].itemGrants) {
                                    if (typeof CatalogConfig[value].itemGrants[x] == "string") {
                                        if (CatalogConfig[value].itemGrants[x].length != 0) {
                                            CatalogEntry.devName = CatalogConfig[value].itemGrants[0]
                                            CatalogEntry.offerId = CatalogConfig[value].itemGrants[0]

                                            CatalogEntry.requirements.push({ "requirementType": "DenyOnItemOwnership", "requiredId": CatalogConfig[value].itemGrants[x], "minQuantity": 1 })
                                            CatalogEntry.itemGrants.push({ "templateId": CatalogConfig[value].itemGrants[x], "quantity": 1 });
                                            CatalogEntry.meta.templateId = CatalogConfig[value].itemGrants[x];
                                            CatalogEntry.metaInfo.push({ "key": "templateId", "value": CatalogConfig[value].itemGrants[x] })
                                        }
                                    }
                                }

                                CatalogEntry.prices[0].basePrice = CatalogConfig[value].price
                                CatalogEntry.prices[0].regularPrice = CatalogConfig[value].price
                                CatalogEntry.prices[0].finalPrice = CatalogConfig[value].price

                                // Make featured items appear on the left side of the screen
                                CatalogEntry.sortPriority = -1

                                if (CatalogEntry.itemGrants.length != 0) {
                                    catalog.storefronts[i].catalogEntries.push(CatalogEntry);
                                }
                            }
                        })
                    }

                    if (value.toLowerCase().startsWith("featured")) {
                        catalog.storefronts.forEach((storefront, i) => {
                            if (storefront.name == "BRWeeklyStorefront") {
                                CatalogEntry.requirements = [];
                                CatalogEntry.itemGrants = [];

                                for (var x in CatalogConfig[value].itemGrants) {
                                    if (typeof CatalogConfig[value].itemGrants[x] == "string") {
                                        if (CatalogConfig[value].itemGrants[x].length != 0) {
                                            CatalogEntry.devName = CatalogConfig[value].itemGrants[0]
                                            CatalogEntry.offerId = CatalogConfig[value].itemGrants[0]

                                            CatalogEntry.requirements.push({ "requirementType": "DenyOnItemOwnership", "requiredId": CatalogConfig[value].itemGrants[x], "minQuantity": 1 })
                                            CatalogEntry.itemGrants.push({ "templateId": CatalogConfig[value].itemGrants[x], "quantity": 1 });
                                            CatalogEntry.meta.templateId = CatalogConfig[value].itemGrants[x];
                                            CatalogEntry.metaInfo.push({ "key":"templateId", "value": CatalogConfig[value].itemGrants[x] })
                                        }
                                    }
                                }

                                CatalogEntry.prices[0].basePrice = CatalogConfig[value].price
                                CatalogEntry.prices[0].regularPrice = CatalogConfig[value].price
                                CatalogEntry.prices[0].finalPrice = CatalogConfig[value].price

                                CatalogEntry.meta.TileSize = "Normal"
                                CatalogEntry.metaInfo[3].value = "Normal"

                                if (CatalogEntry.itemGrants.length != 0) {
                                    catalog.storefronts[i].catalogEntries.push(CatalogEntry);
                                }
                            }
                        })
                    }

                    if (CatalogConfig[value].displayAssetPath.length != 0) {
                        CatalogEntry.meta.displayAssetPath = CatalogConfig[value].displayAssetPath;
                        CatalogEntry.metaInfo.push({"key":"displayAssetPath", "value": CatalogConfig[value].displayAssetPath})
                    }
                    if (CatalogConfig[value].NewDisplayAssetPath.length != 0) {
                        CatalogEntry.meta.NewDisplayAssetPath = CatalogConfig[value].NewDisplayAssetPath;
                        CatalogEntry.metaInfo.push({"key":"NewDisplayAssetPath", "value": CatalogConfig[value].NewDisplayAssetPath})
                    }
                }
            }
        }
    } catch (err) {}

    return catalog;
}

}
if (!config.bFormatV2)
{
function getItemShop() {
    const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "responses", "catalog.json")).toString());
    const CatalogConfig = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "Config", "catalog_config.json").toString()));
    
    const todayAtMidnight = new Date();
    todayAtMidnight.setHours(24, 0, 0, 0)
    const todayOneMinuteBeforeMidnight = new Date(todayAtMidnight.getTime() - 60000);
    const isoDate = todayOneMinuteBeforeMidnight.toISOString();

    try {
        for (let value in CatalogConfig) {
            if (!Array.isArray(CatalogConfig[value].itemGrants)) continue;
            if (CatalogConfig[value].itemGrants.length == 0) continue;
            
            const CatalogEntry = {"devName":"","offerId":"","fulfillmentIds":[],"dailyLimit":-1,"weeklyLimit":-1,"monthlyLimit":-1,"categories":[],"prices":[{"currencyType":"MtxCurrency","currencySubType":"","regularPrice":0,"finalPrice":0,"saleExpiration":"9999-12-02T01:12:00Z","basePrice":0}],"meta":{"SectionId":"Featured","TileSize":"Small"},"matchFilter":"","filterWeight":0,"appStoreId":[],"requirements":[],"offerType":"StaticPrice","giftInfo":{"bIsEnabled":true,"forcedGiftBoxTemplateId":"","purchaseRequirements":[],"giftRecordIds":[]},"refundable":true,"metaInfo":[{"key":"SectionId","value":"Featured"},{"key":"TileSize","value":"Small"}],"displayAssetPath":"","itemGrants":[],"sortPriority":0,"catalogGroupPriority":0};

            let i = catalog.storefronts.findIndex(p => p.name == (value.toLowerCase().startsWith("daily") ? "BRDailyStorefront" : "BRWeeklyStorefront"));
            if (i == -1) continue;

            if (value.toLowerCase().startsWith("daily")) {
                CatalogEntry.sortPriority = -1;
            } else {
                CatalogEntry.meta.TileSize = "Normal";
                CatalogEntry.metaInfo[1].value = "Normal";
            }

            for (let itemGrant of CatalogConfig[value].itemGrants) {
                if (typeof itemGrant != "string") continue;
                if (itemGrant.length == 0) continue;

                CatalogEntry.requirements.push({ "requirementType": "DenyOnItemOwnership", "requiredId": itemGrant, "minQuantity": 1 });
                CatalogEntry.itemGrants.push({ "templateId": itemGrant, "quantity": 1 });
            }

            CatalogEntry.prices = [{
                "currencyType": "MtxCurrency",
                "currencySubType": "",
                "regularPrice": CatalogConfig[value].price,
                "finalPrice": CatalogConfig[value].price,
                "saleExpiration": isoDate,
                "basePrice": CatalogConfig[value].price
            }];

            if (CatalogEntry.itemGrants.length > 0) {
                let uniqueIdentifier = crypto.createHash("sha1").update(`${JSON.stringify(CatalogConfig[value].itemGrants)}_${CatalogConfig[value].price}`).digest("hex");

                CatalogEntry.devName = uniqueIdentifier;
                CatalogEntry.offerId = uniqueIdentifier;

                catalog.storefronts[i].catalogEntries.push(CatalogEntry);
            }
        }
    } catch {}

    return catalog;
}

}

function getOfferID(offerId) {
    const catalog = getItemShop();

    for (let storefront of catalog.storefronts) {
        let findOfferId = storefront.catalogEntries.find(i => i.offerId == offerId);

        if (findOfferId) return {
            name: storefront.name,
            offerId: findOfferId
        };
    }
}

function MakeID() {
    return uuid.v4();
}

function sendXmppMessageToAll(body) {
    if (!global.Clients) return;
    if (typeof body == "object") body = JSON.stringify(body);

    global.Clients.forEach(ClientData => {
        ClientData.client.send(XMLBuilder.create("message")
        .attribute("from", `xmpp-admin@${global.xmppDomain}`)
        .attribute("xmlns", "jabber:client")
        .attribute("to", ClientData.jid)
        .element("body", `${body}`).up().toString());
    });
}

function sendXmppMessageToId(body, toAccountId) {
    if (!global.Clients) return;
    if (typeof body == "object") body = JSON.stringify(body);

    let receiver = global.Clients.find(i => i.accountId == toAccountId);
    if (!receiver) return;

    receiver.client.send(XMLBuilder.create("message")
    .attribute("from", `xmpp-admin@${global.xmppDomain}`)
    .attribute("to", receiver.jid)
    .attribute("xmlns", "jabber:client")
    .element("body", `${body}`).up().toString());
}

function getPresenceFromUser(fromId, toId, offline) {
    if (!global.Clients) return;

    let SenderData = global.Clients.find(i => i.accountId == fromId);
    let ClientData = global.Clients.find(i => i.accountId == toId);

    if (!SenderData || !ClientData) return;

    let xml = XMLBuilder.create("presence")
    .attribute("to", ClientData.jid)
    .attribute("xmlns", "jabber:client")
    .attribute("from", SenderData.jid)
    .attribute("type", offline ? "unavailable" : "available")

    if (SenderData.lastPresenceUpdate.away) xml = xml.element("show", "away").up().element("status", SenderData.lastPresenceUpdate.status).up();
    else xml = xml.element("status", SenderData.lastPresenceUpdate.status).up();

    ClientData.client.send(xml.toString());
}

async function registerUser(discordId, username, email, plainPassword) {
    email = email.toLowerCase();

    if (!username || !email || !plainPassword) {
        return { message: "Username, email, or password is required.", status: 400 };
    }

    if (discordId && await User.findOne({ discordId })) {
        return { message: "You already created an account!", status: 400 };
    }

    if (await User.findOne({ email })) {
        return { message: "Email is already in use.", status: 400 };
    }

    const accountId = MakeID().replace(/-/ig, "");
    const matchmakingId = MakeID().replace(/-/ig, "");

    const emailFilter = /^([a-zA-Z0-9_\.\-])+\@(([a-zA-Z0-9\-])+\.)+([a-zA-Z0-9]{2,4})+$/;
    if (!emailFilter.test(email)) {
        return { message: "You did not provide a valid email address.", status: 400 };
    }
    if (username.length >= 25) {
        return { message: "Your username must be less than 25 characters long.", status: 400 };
    }
    if (username.length < 3) {
        return { message: "Your username must be at least 3 characters long.", status: 400 };
    }
    if (plainPassword.length >= 128) {
        return { message: "Your password must be less than 128 characters long.", status: 400 };
    }
    if (plainPassword.length < 4) {
        return { message: "Your password must be at least 4 characters long.", status: 400 };
    }

    const allowedCharacters = (" !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~").split("");
    for (let character of username) {
        if (!allowedCharacters.includes(character)) {
            return { message: "Your username has special characters, please remove them and try again.", status: 400 };
        }
    }

    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    try {
        await User.create({
            created: new Date().toISOString(),
            discordId: discordId || null,
            accountId,
            username,
            username_lower: username.toLowerCase(),
            email,
            password: hashedPassword,
            matchmakingId
        }).then(async (i) => {
            await Profile.create({ created: i.created, accountId: i.accountId, profiles: profileManager.createProfiles(i.accountId) });
            await Friends.create({ created: i.created, accountId: i.accountId });
        });
    } catch (err) {
        if (err.code == 11000) {
            return { message: `Username or email is already in use.`, status: 400 };
        }

        return { message: "An unknown error has occurred, please try again later.", status: 400 };
    }

    return { message: `Successfully created an account with the username **${username}**`, status: 200 };
}

async function createSAC(code, username, creator) {
    if (!code || !username) return {message: "**Code** or **Ingame Username** is required.", status: 400 };

    const account = await User.findOne({ username })

    if (account == null) return { message: `**${username}** doesnt exist!`}

    if (await SaCCodes.findOne({ code })) return { message: `**${code}** already exist!`, status: 400}; 

    if (await SaCCodes.findOne({ owneraccountId: account.accountId })) return { message: `**${username}** already has an **Code** (**${code}**)!`, status: 400};
    const creatorprofile = (await User.findOne({ discordId: creator }))

    const allowedCharacters = ("!\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~").split("");
    for (let character of allowedCharacters) {
        if (!allowedCharacters.includes(character)) return { message: "The Code has special Characters!", status: 400 };
    }

    try {
        await SaCCodes.create({ created: new Date().toISOString(), createdby: creatorprofile.accountId, owneraccountId: account.accountId , code, code_lower: code.toLowerCase(), code_higher: code.toUpperCase()})
    } catch (error) {
        return { message: error, status: 400}
    }

    return { message: "You successfully created an **Support a Creator** Code!", status: 200}
}

function DecodeBase64(str) {
    return Buffer.from(str, 'base64').toString();
}

function UpdateTokens() {
    fs.writeFileSync("./tokenManager/tokens.json", JSON.stringify({
        accessTokens: global.accessTokens,
        refreshTokens: global.refreshTokens,
        clientTokens: global.clientTokens
    }, null, 2));
}

// start
async function getDivisionPoints(accountId, statType) { // mybe
    const arenaEventListPath = path.join(__dirname, "./../responses/Competetive/Arena/eventlist_arena.json");
    const fallbackEventListPath = path.join(__dirname, "./../responses/eventlistactive.json");
    const eventListPath = fs.existsSync(arenaEventListPath) ? arenaEventListPath : fallbackEventListPath;
    const eventList = JSON.parse(fs.readFileSync(eventListPath, "utf-8"));
    const playerData = await Arena.findOne({ accountId });  // maybe
    const playerDivision = playerData ? playerData.division : 0;

    const arenaEvent = (eventList.events || []).find((event) =>
        event.eventId === "epicgames_Arena_S24_Solo" || event.displayDataId === "ArenaSolo"
    ) || eventList.events[0];

    const eventWindow = arenaEvent?.eventWindows?.find(
        window => window.metadata.divisionRank === playerDivision
    );

    if (!eventWindow) {
        console.log("Division not found in the event list.")
        throw new Error("Division not found in the event list.");
    }

    const scoringTemplate = (eventList.templates || []).find(template =>
        template.eventTemplateId === eventWindow.eventTemplateId
    );

    if (!scoringTemplate) return 0;

    const scoringRule = (scoringTemplate.scoringRules || []).find(rule => rule.trackedStat === statType);

    if (scoringRule) {
        const pointsEarned = scoringRule.rewardTiers[0].pointsEarned;
        return pointsEarned;
    }

    return 0;
}

async function addEliminationHypePoints(user) {
    const points = await getDivisionPoints(user.account_id,"TEAM_ELIMS_STAT_INDEX");
    return await updateHypePoints(user, points);
}

async function addVictoryHypePoints(user) {
    const points = await getDivisionPoints(user.account_id,"PLACEMENT_STAT_INDEX");
    return await updateHypePoints(user, points);
}

async function deductBusFareHypePoints(user) {
    const points = await getDivisionPoints(user.account_id,"MATCH_PLAYED_STAT");
    return await updateHypePoints(user, -points);
}

async function updateHypePoints(user, points) {
    const accountId = user.account_id || user.accountId;
    //const displayName = user.displayName; // username
    

    let playerData = await Arena.findOne({ accountId });
    let currentHype = playerData ? playerData.hype : 0;
    let currentDivision = playerData ? playerData.division : 0;

    currentHype += points;

    const nextDivision = getNextDivision(currentHype, currentDivision);
    currentDivision = nextDivision;

    await Arena.updateOne(
        { accountId },
        { 
            $set: {
                accountId: accountId,
                hype: currentHype,
                division: currentDivision
            }
        },
        { upsert: true }
    );

    return {
        success: true,
        data: `Points updated at ${currentHype}, Current Division: ${currentDivision}`
        // log if  user got it / yk yk
       
    };
}  

function getNextDivision(hypePoints, currentDivision) {
    const thresholds = [400, 800, 1200, 2000, 3000, 5000, 7500, 10000, 15000, 15000];
    for (let i = 0; i < thresholds.length; i++) {
        if (hypePoints < thresholds[i]) return i;
    }
    return currentDivision;
}



function getAccountIdData(UserID) {
    const account_id = UserID ? UserID.split("|")[1] : "";

    return account_id;
}

function PlaylistNames(playlist) {
    switch (playlist) {
        case "2":
            return "Playlist_DefaultSolo";
        case "10":
            return "Playlist_DefaultDuo";
        case "9":
            return "Playlist_DefaultSquad";
        case "50":
            return "Playlist_50v50";
        case "11":
            return "Playlist_50v50";
        case "13":
            return "Playlist_HighExplosives_Squads";
        case "22":
            return "Playlist_5x20";
        case "36":
            return "Playlist_Blitz_Solo";
        case "37":
            return "Playlist_Blitz_Duos";
        case "19":
            return "Playlist_Blitz_Squad";
        case "33":
            return "Playlist_Carmine";
        case "32":
            return "Playlist_Fortnite";
        case "23":
            return "Playlist_HighExplosives_Solo";
        case "24":
            return "Playlist_HighExplosives_Squads";
        case "44":
            return "Playlist_Impact_Solo";
        case "45":
            return "Playlist_Impact_Duos";
        case "46":
            return "Playlist_Impact_Squads";
        case "35":
            return "Playlist_Playground";
        case "30":
            return "Playlist_SkySupply";
        case "42":
            return "Playlist_SkySupply_Duos";
        case "43":
            return "Playlist_SkySupply_Squads";
        case "41":
            return "Playlist_Snipers";
        case "39":
            return "Playlist_Snipers_Solo";
        case "40":
            return "Playlist_Snipers_Duos";
        case "26":
            return "Playlist_SolidGold_Solo";
        case "27":
            return "Playlist_SolidGold_Squads";
        case "28":
            return "Playlist_ShowdownAlt_Solo";
        case "solo":
            return "2";
        case "duo":
            return "10";
        case "squad":
            return "9";
        default:
            return playlist;
    }
}

module.exports = {
    sleep,
    GetVersionInfo,
    getContentPages,
    getItemShop,
    getOfferID,
    MakeID,
    sendXmppMessageToAll,
    sendXmppMessageToId,
    getPresenceFromUser,
    registerUser,
    createSAC,
    DecodeBase64,
    UpdateTokens,
    getAccountIdData,
    addEliminationHypePoints,
    addVictoryHypePoints,
    deductBusFareHypePoints,
    PlaylistNames
}