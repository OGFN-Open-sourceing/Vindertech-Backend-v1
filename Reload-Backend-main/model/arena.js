const mongoose = require('mongoose');
const log = require("../structs/log.js");

const arenaSchema = new mongoose.Schema(
    {
        "accountId": { type: String, required: true, unique: true },
        "discordId": { type: String, required: false }, // <- new field     
        "hype": { type: Number, default: 0 },
        "division": { type: Number, default: 1 }
    },
    {
        "collection": "arena"
    }
);

const Arena = mongoose.model('Arena', arenaSchema);

// log here

//log.ArenaLog("Arena model loaded  (i think?!)");
// export the model

module.exports = Arena;
