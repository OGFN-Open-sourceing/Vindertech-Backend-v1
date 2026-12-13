const Express = require("express");
const app = Express.Router();
const discovery = require("./../responses/Discovery/discovery_frontend.json");
const discovery2630 = require("./../responses/Discovery/discovery_frontend_2630.json");
const discovery2711 = require("./../responses/Discovery/discovery_frontend_2711.json");
const discoveryAssets = require("./../responses/Discovery/discovery_api_assets.json");
const discoveryAssets2630 = require("./../responses/Discovery/discovery_api_assets_2630.json");
const log = require("./../structs/log.js");
const functions = require("./../structs/functions.js");

function getFavoriteStore() {
    if (!global.discoveryFavorites || typeof global.discoveryFavorites !== "object") {
        global.discoveryFavorites = {};
    }

    return global.discoveryFavorites;
}

function is2630Client(req) {
    const ua = String(req.headers["user-agent"] || "");
    const stream = String(req.query?.stream || "");
    const branch = String(req.params?.branch || "");
    const raw = `${ua} ${stream} ${branch} ${req.originalUrl || ""}`;

    return /Release-26\.30/i.test(raw) || /\b26\.30\b/.test(raw);
}

function isS27Client(req) {
    if (is2630Client(req)) {
        return false;
    }

    const ua = String(req.headers["user-agent"] || "");
    const stream = String(req.query?.stream || "");
    const branch = String(req.params?.branch || "");
    const raw = `${ua} ${stream} ${branch} ${req.originalUrl || ""}`;
    const match = raw.match(/Release-(\d+)\.(\d+)/i);

    if (!match) {
        return false;
    }

    const major = Number(match[1]);
    return Number.isFinite(major) && major >= 27;
}

function shouldInjectCompetitiveDiscovery(req) {
    return true;
}

function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
}

function createCompetitiveLinks() {
    return [
        { linkCode: "playlist_comp_solo", title: "Arena Solo", overridePlaylist: "playlist_showdownalt_solo" },
        { linkCode: "playlist_showdownalt_solo", title: "Arena Solo" },
        { linkCode: "playlist_showdown_solo", title: "Tournament Solo" },
        { linkCode: "playlist_showdown_duos", title: "Tournament Duos" },
        { linkCode: "playlist_showdown_trios", title: "Tournament Trios" },
        { linkCode: "playlist_showdowntournament_solo", title: "Tournament Solo" }
    ];
}

function createCompetitiveResult(linkCode, title, overridePlaylist) {
    return {
        lastVisited: null,
        linkCode,
        isFavorite: false,
        linkData: {
            namespace: "fn",
            mnemonic: linkCode,
            linkType: "BR:Playlist",
            active: true,
            disabled: false,
            version: 95,
            moderationStatus: "Unmoderated",
            accountId: "epic",
            creatorName: "Epic",
            descriptionTags: ["competitive"],
            metadata: {
                image_url: "https://i.imgur.com/0SJtgwA.png",
                matchmaking: {
                    override_playlist: overridePlaylist || linkCode
                }
            }
        }
    };
}

function createCompetitiveSummaryResult(linkCode) {
    return {
        lastVisited: null,
        linkCode,
        isFavorite: false,
        globalCCU: 1,
        lockStatus: "UNLOCKED",
        lockStatusReason: "NONE",
        isVisible: true
    };
}

function createCompetitiveV1Result(linkCode, title, overridePlaylist) {
    return {
        lastVisited: null,
        linkCode,
        isFavorite: false,
        linkData: {
            namespace: "fn",
            mnemonic: linkCode,
            linkType: "BR:Playlist",
            active: true,
            disabled: false,
            version: 95,
            moderationStatus: "Unmoderated",
            accountId: "epic",
            creatorName: "Epic",
            descriptionTags: ["competitive"],
            metadata: {
                image_url: "https://cdn2.unrealengine.com/Fortnite/fortnite-game/playlisttiles/BR04_LTM_SoloShowdown-1024x512-0f522b0881adebfe241c6527f03c9140f70b88a7.png",
                matchmaking: {
                    override_playlist: overridePlaylist || linkCode
                }
            }
        }
    };
}

function createCompetitiveFullResultFromTemplate(templateResult, linkCode, title, overridePlaylist, imageUrl) {
    const base = templateResult && typeof templateResult === "object"
        ? deepClone(templateResult)
        : {
            lastVisited: null,
            linkCode,
            isFavorite: false,
            linkData: {
                namespace: "fn",
                mnemonic: linkCode,
                linkType: "BR:Playlist",
                active: true,
                disabled: false,
                version: 95,
                moderationStatus: "Unmoderated",
                accountId: "epic",
                creatorName: "Epic",
                descriptionTags: [],
                metadata: {
                    image_url: imageUrl,
                    title,
                    matchmaking: { override_playlist: overridePlaylist || linkCode }
                }
            }
        };

    base.lastVisited = null;
    base.linkCode = linkCode;
    base.isFavorite = false;

    if (!base.linkData || typeof base.linkData !== "object") {
        base.linkData = {};
    }

    base.linkData.namespace = base.linkData.namespace || "fn";
    base.linkData.mnemonic = linkCode;
    base.linkData.linkType = "BR:Playlist";
    base.linkData.active = true;
    base.linkData.disabled = false;
    base.linkData.accountId = base.linkData.accountId || "epic";
    base.linkData.creatorName = base.linkData.creatorName || "Epic";

    if (!Array.isArray(base.linkData.descriptionTags)) {
        base.linkData.descriptionTags = [];
    }
    if (!base.linkData.descriptionTags.includes("competitive")) {
        base.linkData.descriptionTags.push("competitive");
    }

    if (!base.linkData.metadata || typeof base.linkData.metadata !== "object") {
        base.linkData.metadata = {};
    }

    base.linkData.metadata.image_url = imageUrl || base.linkData.metadata.image_url;
    base.linkData.metadata.title = title;
    base.linkData.metadata.tagline = base.linkData.metadata.tagline || title;
    base.linkData.metadata.introduction = base.linkData.metadata.introduction || title;

    if (!base.linkData.metadata.matchmaking || typeof base.linkData.metadata.matchmaking !== "object") {
        base.linkData.metadata.matchmaking = {};
    }
    base.linkData.metadata.matchmaking.override_playlist = overridePlaylist || linkCode;

    if (base.linkData.metadata.alt_title && typeof base.linkData.metadata.alt_title === "object") {
        base.linkData.metadata.alt_title.en = title;
    }
    if (base.linkData.metadata.alt_tagline && typeof base.linkData.metadata.alt_tagline === "object") {
        base.linkData.metadata.alt_tagline.en = title;
    }
    if (base.linkData.metadata.alt_introduction && typeof base.linkData.metadata.alt_introduction === "object") {
        base.linkData.metadata.alt_introduction.en = title;
    }

    return base;
}

function createCompetitiveSummaryResultFromTemplate(templateSummaryResult, linkCode) {
    const base = templateSummaryResult && typeof templateSummaryResult === "object"
        ? deepClone(templateSummaryResult)
        : createCompetitiveSummaryResult(linkCode);

    base.lastVisited = null;
    base.linkCode = linkCode;
    base.isFavorite = false;

    if (Object.prototype.hasOwnProperty.call(base, "globalCCU")) {
        base.globalCCU = Number.isFinite(Number(base.globalCCU)) ? Number(base.globalCCU) : 1;
    }
    if (Object.prototype.hasOwnProperty.call(base, "lockStatus")) {
        base.lockStatus = "UNLOCKED";
    }
    if (Object.prototype.hasOwnProperty.call(base, "lockStatusReason")) {
        base.lockStatusReason = "NONE";
    }
    if (Object.prototype.hasOwnProperty.call(base, "isVisible")) {
        base.isVisible = true;
    }

    return base;
}

function normalizeV2PanelLayout(payload) {
    if (!payload || !Array.isArray(payload.Panels)) {
        return payload;
    }

    for (const panel of payload.Panels) {
        const tags = Array.isArray(panel.FeatureTags) ? panel.FeatureTags.filter((tag) => !/^col:\d+$/i.test(String(tag))) : [];
        tags.push("col:4");
        panel.FeatureTags = tags;
    }

    return payload;
}

function ensureCompetitivePanelInV2(payload, options = {}) {
    if (!payload || !Array.isArray(payload.Panels)) {
        return payload;
    }

    const preferSecondRow = options.preferSecondRow === true;

    if (preferSecondRow) {
        const byEpicIndex = payload.Panels.findIndex((entry) => String(entry?.PanelName || "").toLowerCase().includes("byepic"));
        const templatePanel = payload.Panels[byEpicIndex >= 0 ? byEpicIndex : 0];
        const templateSummaryResult = templatePanel?.FirstPage?.results?.find((entry) => entry && typeof entry === "object") || null;
        const templatePageResult = templatePanel?.Pages?.[0]?.results?.find((entry) => entry?.linkData) || null;

        if (!templatePanel) {
            return payload;
        }

        let panel = payload.Panels.find((entry) => {
            const panelName = String(entry?.PanelName || "").toLowerCase();
            const tags = Array.isArray(entry?.FeatureTags) ? entry.FeatureTags.map((tag) => String(tag).toLowerCase()) : [];
            return panelName.includes("competitive") || tags.includes("competitive");
        });

        if (!panel) {
            panel = deepClone(templatePanel);
            panel.PanelName = "Competitive_V1";
            const templateTags = Array.isArray(templatePanel.FeatureTags) ? templatePanel.FeatureTags.filter((tag) => !/^col:\d+$/i.test(String(tag))) : [];
            panel.FeatureTags = [...templateTags, "col:5", "competitive"];

            if (Array.isArray(panel.FirstPage)) panel.FirstPage = { results: [], hasMore: false, panelTargetName: null };
            if (!panel.FirstPage || typeof panel.FirstPage !== "object") panel.FirstPage = { results: [], hasMore: false, panelTargetName: null };
            if (!Array.isArray(panel.FirstPage.results)) panel.FirstPage.results = [];

            if (!Array.isArray(panel.Pages)) panel.Pages = [{ results: [], hasMore: false }];
            if (!panel.Pages[0]) panel.Pages[0] = { results: [], hasMore: false };
            if (!Array.isArray(panel.Pages[0].results)) panel.Pages[0].results = [];

            panel.FirstPage.results = [];
            panel.Pages[0].results = [];

            const insertAt = byEpicIndex >= 0 ? byEpicIndex + 1 : 1;
            payload.Panels.splice(insertAt, 0, panel);
        }

        if (!panel.FirstPage) panel.FirstPage = { results: [], hasMore: false, panelTargetName: null };
        if (!Array.isArray(panel.FirstPage.results)) panel.FirstPage.results = [];
        if (!Array.isArray(panel.Pages)) panel.Pages = [{ results: [], hasMore: false }];
        if (!panel.Pages[0]) panel.Pages[0] = { results: [], hasMore: false };
        if (!Array.isArray(panel.Pages[0].results)) panel.Pages[0].results = [];

        const firstPageCodes = new Set(panel.FirstPage.results.map((entry) => String(entry?.linkCode || "").toLowerCase()));
        const pageCodes = new Set(panel.Pages[0].results.map((entry) => String(entry?.linkCode || "").toLowerCase()));

        for (const link of createCompetitiveLinks()) {
            const lowerCode = link.linkCode.toLowerCase();
            if (!firstPageCodes.has(lowerCode)) {
                panel.FirstPage.results.push(createCompetitiveSummaryResultFromTemplate(templateSummaryResult, link.linkCode));
            }
            if (!pageCodes.has(lowerCode)) {
                panel.Pages[0].results.push(
                    createCompetitiveFullResultFromTemplate(
                        templatePageResult,
                        link.linkCode,
                        link.title,
                        link.overridePlaylist,
                        "https://cdn2.unrealengine.com/Fortnite/fortnite-game/playlisttiles/BR04_LTM_SoloShowdown-1024x512-0f522b0881adebfe241c6527f03c9140f70b88a7.png"
                    )
                );
            }
        }

        return payload;
    }

    const mainPanel = payload.Panels.find((entry) => String(entry?.PanelName || "").toLowerCase().includes("byepic")) || payload.Panels[0];
    const templatePageResult = mainPanel?.Pages?.[0]?.results?.find((entry) => entry?.linkData) || null;
    if (!mainPanel) {
        return payload;
    }

    if (!Array.isArray(mainPanel.Pages)) {
        mainPanel.Pages = [{ results: [], hasMore: false }];
    }
    if (!mainPanel.Pages[0]) {
        mainPanel.Pages[0] = { results: [], hasMore: false };
    }
    if (!Array.isArray(mainPanel.Pages[0].results)) {
        mainPanel.Pages[0].results = [];
    }

    const pageCodes = new Set(mainPanel.Pages[0].results.map((entry) => String(entry?.linkCode || "").toLowerCase()));

    for (const link of createCompetitiveLinks()) {
        if (!pageCodes.has(link.linkCode.toLowerCase())) {
            mainPanel.Pages[0].results.push(
                createCompetitiveFullResultFromTemplate(
                    templatePageResult,
                    link.linkCode,
                    link.title,
                    link.overridePlaylist,
                    "https://cdn2.unrealengine.com/Fortnite/fortnite-game/playlisttiles/BR04_LTM_SoloShowdown-1024x512-0f522b0881adebfe241c6527f03c9140f70b88a7.png"
                )
            );
        }
    }

    return payload;
}

function ensureCompetitivePanelInV1(payload) {
    if (!payload || !Array.isArray(payload.Panels)) {
        return payload;
    }

    const byEpicIndex = payload.Panels.findIndex((entry) => String(entry?.PanelName || "").toLowerCase().includes("byepic"));
    const templatePanel = payload.Panels[byEpicIndex >= 0 ? byEpicIndex : 0];
    const templatePageResult = templatePanel?.Pages?.[0]?.results?.find((entry) => entry?.linkData) || null;

    if (!templatePanel) {
        return payload;
    }

    let competitivePanel = payload.Panels.find((entry) => {
        const name = String(entry?.PanelName || "").toLowerCase();
        return name.includes("competitive");
    });

    if (!competitivePanel) {
        competitivePanel = deepClone(templatePanel);
        competitivePanel.PanelName = `${String(templatePanel.PanelName || "ByEpicWoven")}_Competitive`;

        if (!Array.isArray(competitivePanel.Pages)) {
            competitivePanel.Pages = [{ results: [], hasMore: false }];
        }
        if (!competitivePanel.Pages[0]) {
            competitivePanel.Pages[0] = { results: [], hasMore: false };
        }
        if (!Array.isArray(competitivePanel.Pages[0].results)) {
            competitivePanel.Pages[0].results = [];
        }

        competitivePanel.Pages[0].results = [];
        competitivePanel.Pages[0].hasMore = false;

        const insertAt = byEpicIndex >= 0 ? byEpicIndex + 1 : 1;
        payload.Panels.splice(insertAt, 0, competitivePanel);
    }

    const hasCompetitivePanel = Array.isArray(competitivePanel?.Pages?.[0]?.results) &&
        competitivePanel.Pages[0].results.some((item) => {
            const code = String(item?.linkCode || "").toLowerCase();
            return code.includes("showdown") || code.includes("comp_solo");
        });

    if (hasCompetitivePanel) {
        return payload;
    }

    if (!Array.isArray(competitivePanel.Pages)) {
        competitivePanel.Pages = [{ results: [], hasMore: false }];
    }
    if (!competitivePanel.Pages[0]) {
        competitivePanel.Pages[0] = { results: [], hasMore: false };
    }
    if (!Array.isArray(competitivePanel.Pages[0].results)) {
        competitivePanel.Pages[0].results = [];
    }

    const pageCodes = new Set(competitivePanel.Pages[0].results.map((entry) => String(entry?.linkCode || "").toLowerCase()));

    for (const link of createCompetitiveLinks()) {
        if (!pageCodes.has(link.linkCode.toLowerCase())) {
            competitivePanel.Pages[0].results.push(
                createCompetitiveFullResultFromTemplate(
                    templatePageResult,
                    link.linkCode,
                    link.title,
                    link.overridePlaylist,
                    "https://cdn2.unrealengine.com/Fortnite/fortnite-game/playlisttiles/BR04_LTM_SoloShowdown-1024x512-0f522b0881adebfe241c6527f03c9140f70b88a7.png"
                )
            );
        }
    }

    return payload;
}

function resolveDiscoveryBranch(req) {
    if (req.params?.branch) {
        return req.params.branch;
    }

    const wildcardPath = req.params?.[0];
    if (wildcardPath && String(wildcardPath).trim().length > 0) {
        return String(wildcardPath).split("/")[0];
    }

    const userAgent = String(req.headers?.["user-agent"] || "");
    const match = userAgent.match(/\+\+Fortnite\+Release-\d+\.\d+/);
    return match ? match[0] : "++Fortnite+Release-26.30";
}

function logDiscoveryHit(req, routeName) {
    if (!is2630Client(req)) {
        return;
    }

    log.debug(`[DISCOVERY:${routeName}] ${req.method} ${req.originalUrl}`);
}

function getDiscoveryV1(req) {
    if (is2630Client(req)) {
        const basePayload = discovery2630.v1 || discovery2630.v2 || discovery.v1 || discovery;
        const payload = deepClone(basePayload);
        ensureCompetitivePanelInV1(payload);
        return payload;
    }

    if (isS27Client(req)) {
        const basePayload = discovery2711.v1 || discovery2711.v2 || discovery.v1 || discovery2711 || discovery;
        const payload = deepClone(basePayload);
        ensureCompetitivePanelInV1(payload);
        return payload;
    }

    if (shouldInjectCompetitiveDiscovery(req)) {
        const basePayload = discovery.v1 || discovery;
        const payload = deepClone(basePayload);
        ensureCompetitivePanelInV1(payload);
        return payload;
    }

    return discovery.v1 || discovery;
}

function getDiscoveryV2(req) {
    if (is2630Client(req)) {
        const basePayload = discovery2630.v2 || discovery2630.v1 || discovery.v2 || discovery.v1 || discovery;
        const payload = deepClone(basePayload);
        ensureCompetitivePanelInV2(payload);
        return payload;
    }

    if (isS27Client(req)) {
        const basePayload = discovery2711.v2 || discovery2711.v1 || discovery2711 || discovery.v2 || discovery.v1 || discovery;
        const payload = deepClone(basePayload);
        normalizeV2PanelLayout(payload);
        ensureCompetitivePanelInV2(payload, { preferSecondRow: true });
        return payload;
    }

    if (shouldInjectCompetitiveDiscovery(req)) {
        const basePayload = discovery.v2 || discovery.v1 || discovery;
        const payload = deepClone(basePayload);
        ensureCompetitivePanelInV2(payload, { preferSecondRow: true });
        return payload;
    }

    return discovery.v2 || discovery.v1 || discovery;
}

function getMnemonicResults(req) {
    const source = is2630Client(req) ? getDiscoveryV1(req) : getDiscoveryV2(req);
    const results = [];

    for (const panel of source?.Panels || []) {
        const pages = Array.isArray(panel?.Pages) ? panel.Pages : [];
        for (const page of pages) {
            const pageResults = Array.isArray(page?.results) ? page.results : [];
            for (const entry of pageResults) {
                if (entry?.linkData?.mnemonic) results.push(entry.linkData);
            }
        }
    }

    return results;
}

function getDiscoveryAssets(req) {
    if (is2630Client(req)) {
        return discoveryAssets2630 || discoveryAssets;
    }

    return discoveryAssets;
}

function sendDiscoveryV1(req, res, routeName) {
    logDiscoveryHit(req, routeName);
    return res.json(getDiscoveryV1(req));
}

function sendDiscoveryV2(req, res, routeName) {
    logDiscoveryHit(req, routeName);
    return res.json(getDiscoveryV2(req));
}

app.post("*/api/v2/discovery/surface/*", async (req, res) => {
    sendDiscoveryV2(req, res, "v2-surface-post");
});

app.get("*/api/v2/discovery/surface/*", async (req, res) => {
    sendDiscoveryV2(req, res, "v2-surface-get");
});

app.post("*/discovery/surface/*", async (req, res) => {
    sendDiscoveryV1(req, res, "v1-surface-post");
});

app.get("*/discovery/surface/*", async (req, res) => {
    sendDiscoveryV1(req, res, "v1-surface-get");
});

app.post("/api/v1/discovery/surface/*", async (req, res) => {
    sendDiscoveryV1(req, res, "api-v1-surface-post");
});

app.get("/api/v1/discovery/surface/*", async (req, res) => {
    sendDiscoveryV1(req, res, "api-v1-surface-get");
});

app.post("/api/v1/discovery/surface/:accountId", async (req, res) => {
    sendDiscoveryV1(req, res, "api-v1-surface-account-post");
});

app.get("/api/v1/discovery/surface/:accountId", async (req, res) => {
    sendDiscoveryV1(req, res, "api-v1-surface-account-get");
});

app.post("/api/v2/discovery/surface/*", async (req, res) => {
    sendDiscoveryV2(req, res, "api-v2-surface-post");
});

app.get("/api/v2/discovery/surface/*", async (req, res) => {
    sendDiscoveryV2(req, res, "api-v2-surface-get");
});

app.post("/fortnite/api/game/v2/creative/discovery/surface/*", async (req, res) => {
    sendDiscoveryV2(req, res, "creative-v2-surface-post");
});

app.get("/fortnite/api/game/v2/creative/discovery/surface/*", async (req, res) => {
    sendDiscoveryV2(req, res, "creative-v2-surface-get");
});

app.get("/fortnite/api/discovery/accessToken/:branch", async (req, res) => {
    const token = is2630Client(req) ? "lawinstokenlol" : "reloadbackendogfncenteruwuwu";

    res.json({
        "branchName": resolveDiscoveryBranch(req),
        "appId": "Fortnite",
        "token": token
    });
});

app.get("/fortnite/api/discovery/accessToken/*", async (req, res) => {
    const token = is2630Client(req) ? "lawinstokenlol" : "reloadbackendogfncenteruwuwu";

    res.json({
        "branchName": resolveDiscoveryBranch(req),
        "appId": "Fortnite",
        "token": token
    });
});

app.post("/links/api/fn/mnemonic", async (req, res) => {
    res.json(getMnemonicResults(req));
});

app.get("/links/api/fn/mnemonic/:playlist/related", async (req, res) => {
    const response = {
        "parentLinks": [],
        "links": {}
    };

    if (req.params.playlist) {
        for (const linkData of getMnemonicResults(req)) {
            if (linkData.mnemonic == req.params.playlist) {
                response.links[req.params.playlist] = linkData;
            }
        }
    }

    res.json(response);
});

app.get("/links/api/fn/mnemonic/*", async (req, res) => {
    const mnemonic = req.url.split("/").slice(-1)[0];
    for (const linkData of getMnemonicResults(req)) {
        if (linkData.mnemonic == mnemonic) {
            return res.json(linkData);
        }
    }

    return res.status(404).json({ error: "mnemonic_not_found" });
});

app.post("/api/v1/links/lock-status/:accountId/check", async (req, res) => {
    const linkCodes = Array.isArray(req.body?.linkCodes) ? req.body.linkCodes : [];
    const results = linkCodes.map((linkCode) => ({
        playerId: req.params.accountId,
        linkCode,
        lockStatus: "UNLOCKED",
        lockStatusReason: "NONE",
        isVisible: true
    }));

    res.json({ results, hasMore: false });
});

app.post("/api/v1/links/history/:accountId/:linkCode", async (req, res) => {
    res.status(204).end();
});

app.get("/api/v1/links/history/:accountId", async (req, res) => {
    res.json({ results: [], hasMore: false });
});

app.get("/api/v1/links/favorites/:accountId", async (req, res) => {
    const store = getFavoriteStore();
    const favorites = Array.from(store[req.params.accountId] || []);

    res.json({
        accountId: req.params.accountId,
        results: favorites,
        hasMore: false
    });
});

app.post("/api/v1/links/favorites/:accountId/check", async (req, res) => {
    const favoriteSet = getFavoriteStore()[req.params.accountId] || new Set();
    const linkCodes = Array.isArray(req.body?.linkCodes) ? req.body.linkCodes : [];
    const results = linkCodes.map((linkCode) => ({
        accountId: req.params.accountId,
        linkCode,
        isFavorite: favoriteSet.has(linkCode)
    }));

    res.json({ results, hasMore: false });
});

app.post("/api/v1/links/favorites/:accountId/:linkCode", async (req, res) => {
    const store = getFavoriteStore();
    if (!store[req.params.accountId]) {
        store[req.params.accountId] = new Set();
    }

    store[req.params.accountId].add(req.params.linkCode);

    res.json({
        accountId: req.params.accountId,
        linkCode: req.params.linkCode,
        favorite: true
    });
});

app.delete("/api/v1/links/favorites/:accountId/:linkCode", async (req, res) => {
    const store = getFavoriteStore();
    if (!store[req.params.accountId]) {
        store[req.params.accountId] = new Set();
    }

    store[req.params.accountId].delete(req.params.linkCode);

    res.json({
        accountId: req.params.accountId,
        linkCode: req.params.linkCode,
        favorite: false
    });
});

app.post("/api/v1/assets/Fortnite/*", async (req, res) => {
    logDiscoveryHit(req, "assets-post-1");
    res.json(getDiscoveryAssets(req));
});

app.post("/api/v1/assets/Fortnite/*/*", async (req, res) => {
    logDiscoveryHit(req, "assets-post-2");
    res.json(getDiscoveryAssets(req));
});

app.get("/api/v1/assets/Fortnite/*", async (req, res) => {
    logDiscoveryHit(req, "assets-get-1");
    res.json(getDiscoveryAssets(req));
});

app.get("/api/v1/assets/Fortnite/*/*", async (req, res) => {
    logDiscoveryHit(req, "assets-get-2");
    res.json(getDiscoveryAssets(req));
});

module.exports = app;