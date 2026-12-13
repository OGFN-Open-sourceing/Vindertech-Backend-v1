const jwt = require("jsonwebtoken");

const User = require("../model/user.js");
const functions = require("../structs/functions.js");
const error = require("../structs/error.js");

async function verifyToken(req, res, next) {
    let authErr = () => error.createError(
        "errors.com.epicgames.common.authorization.authorization_failed",
        `Authorization failed for ${req.originalUrl}`, 
        [req.originalUrl], 1032, undefined, 401, res
    );

    const authorizationHeader = String(req.headers["authorization"] || "").trim();
    if (!authorizationHeader) return authErr();

    const bearerMatch = authorizationHeader.match(/^bearer\s+(.+)$/i);
    if (!bearerMatch) return authErr();

    const rawToken = String(bearerMatch[1] || "").trim();
    const token = rawToken.startsWith("eg1~") ? rawToken.slice(4) : rawToken;

    try {
        const decodedToken = jwt.decode(token);

        const tokenCandidates = [rawToken, `eg1~${token}`, token];
        if (!global.accessTokens.find(i => tokenCandidates.includes(i.token))) throw new Error("Invalid token.");

        if (DateAddHours(new Date(decodedToken.creation_date), decodedToken.hours_expire).getTime() <= new Date().getTime()) {
            throw new Error("Expired access token.");
        }

        req.user = await User.findOne({ accountId: decodedToken.sub }).lean();

        if (req.user.banned) return error.createError(
            "errors.com.epicgames.account.account_not_active",
            "You have been permanently banned from Fortnite.", 
            [], -1, undefined, 400, res
        );

        next();
    } catch {
        let accessIndex = global.accessTokens.findIndex(i => i.token == `eg1~${token}` || i.token == token);
        if (accessIndex != -1) {
            global.accessTokens.splice(accessIndex, 1);

            functions.UpdateTokens();
        }
        
        return authErr();
    }
}

async function verifyClient(req, res, next) {
    let authErr = () => error.createError(
        "errors.com.epicgames.common.authorization.authorization_failed",
        `Authorization failed for ${req.originalUrl}`, 
        [req.originalUrl], 1032, undefined, 401, res
    );

    const authorizationHeader = String(req.headers["authorization"] || "").trim();
    if (!authorizationHeader) return authErr();

    const bearerMatch = authorizationHeader.match(/^bearer\s+(.+)$/i);
    if (!bearerMatch) return authErr();

    const rawToken = String(bearerMatch[1] || "").trim();
    const token = rawToken.startsWith("eg1~") ? rawToken.slice(4) : rawToken;

    try {
        const decodedToken = jwt.decode(token);

        const tokenCandidates = [rawToken, `eg1~${token}`, token];
        let findAccess = global.accessTokens.find(i => tokenCandidates.includes(i.token));

        if (!findAccess && !global.clientTokens.find(i => tokenCandidates.includes(i.token))) throw new Error("Invalid token.");

        if (DateAddHours(new Date(decodedToken.creation_date), decodedToken.hours_expire).getTime() <= new Date().getTime()) {
            throw new Error("Expired access/client token.");
        }

        if (findAccess) {
            req.user = await User.findOne({ accountId: decodedToken.sub }).lean();

            if (req.user.banned) return error.createError(
                "errors.com.epicgames.account.account_not_active",
                "You have been permanently banned from Fortnite.", 
                [], -1, undefined, 400, res
            );
        }

        next();
    } catch (err) {
        let accessIndex = global.accessTokens.findIndex(i => i.token == `eg1~${token}` || i.token == token);
        if (accessIndex != -1) global.accessTokens.splice(accessIndex, 1);

        let clientIndex = global.clientTokens.findIndex(i => i.token == `eg1~${token}` || i.token == token);
        if (clientIndex != -1) global.clientTokens.splice(clientIndex, 1);

        if (accessIndex != -1 || clientIndex != -1) functions.UpdateTokens();
        
        return authErr();
    }
}

function DateAddHours(pdate, number) {
    let date = pdate;
    date.setHours(date.getHours() + number);

    return date;
}

module.exports = {
    verifyToken,
    verifyClient
}