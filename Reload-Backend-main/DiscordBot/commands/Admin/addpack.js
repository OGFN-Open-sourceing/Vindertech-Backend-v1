const { MessageEmbed } = require("discord.js");
const path = require("path");
const fs = require("fs");
const Users = require('../../../model/user.js');
const Profiles = require('../../../model/profiles.js');
const log = require("../../../structs/log.js");
const destr = require("destr");
const config = require('../../../Config/config.json');
const uuid = require("uuid");

const DM_ENABLED = true;

module.exports = {
    commandInfo: {
        name: "addpack",
        description: "Give a user a cosmetic pack as a real gift.",
        options: [
            {
                name: "pack",
                description: "The pack you want to give",
                required: true,
                type: 3,
                choices: [
                    { name: "OG Pack", value: "og" },
                    { name: "Starter Pack", value: "starterpack" },
                    { name: "Founders Pack", value: "founderspack" }
                ]
            },
            {
                name: "user",
                description: "User to receive the pack",
                required: true,
                type: 6
            },
            {
                name: "giftbox",
                description: "Gift box style",
                required: false,
                type: 3,
                choices: [
                    { name: "Default", value: "GiftBox:GB_Default" },
                    { name: "MakeGood", value: "GiftBox:GB_MakeGood" },
                    { name: "Promo", value: "GiftBox:GB_Promo" }
                ]
            }
        ]
    },

    async execute(interaction) {

        if (!config.moderators.includes(interaction.user.id)) {
            return interaction.reply({ content: "No permission.", ephemeral: true });
        }

        await interaction.deferReply({ ephemeral: true });

        const pack = interaction.options.getString("pack");
        const giftBoxType = interaction.options.getString("giftbox") || "GiftBox:GB_Default";
        const selectedUser = interaction.options.getUser("user");

        try {

            const targetUser = await Users.findOne({ discordId: selectedUser.id });
            if (!targetUser) return interaction.editReply({ content: "User has no account." });

            const profileDoc = await Profiles.findOne({ accountId: targetUser.accountId });
            if (!profileDoc) return interaction.editReply({ content: "Profile not found." });

            const athena = profileDoc.profiles.athena;
            const commonCore = profileDoc.profiles.common_core;

            const allItems = destr(
                fs.readFileSync(
                    path.join(__dirname, "../../../Config/DefaultProfiles/allathena.json"),
                    'utf8'
                )
            );

            const currentItems = athena.items || {};
            let ids = [];

            if (pack === "og") {
                ids = [
                    "AthenaCharacter:CID_039_Athena_Commando_F_Disco",
                    "AthenaCharacter:CID_035_Athena_Commando_M_Medieval",
                    "AthenaCharacter:CID_032_Athena_Commando_M_Medieval",
                    "AthenaCharacter:CID_033_Athena_Commando_F_Medieval",
                    "AthenaCharacter:CID_032_Athena_Commando_F_Medieval",
                    "AthenaCharacter:CID_028_Athena_Commando_F",
                    "AthenaCharacter:CID_017_Athena_Commando_M",
                    "AthenaCharacter:CID_030_Athena_Commando_M_Halloween",
                    "AthenaCharacter:CID_029_Athena_Commando_F_Halloween",
                    "AthenaPickaxe:Pickaxe_Lockjaw",
                    "AthenaPickaxe:Pickaxe_ID_013_Teslacoil",
                    "AthenaGlider:Glider_Warthog",
                    "AthenaGlider:Umbrella_Snowflake",
                    "AthenaDance:EID_Floss",
                    "AthenaDance:EID_TakeTheL",
                    "AthenaDance:EID_BestMates",
                    "AthenaDance:EID_Hype",
                    "AthenaDance:EID_GoodVibes",
                    "AthenaDance:EID_RideThePony_Athena"
                 ];
            }

            if (pack === "starterpack") {
                ids = [
                    "AthenaCharacter:CID_039_Athena_Commando_F_Disco",
                    "AthenaCharacter:CID_035_Athena_Commando_M_Medieval",
                    "AthenaCharacter:CID_032_Athena_Commando_M_Medieval",
                    "AthenaCharacter:CID_033_Athena_Commando_F_Medieval",
                    "AthenaCharacter:CID_032_Athena_Commando_F_Medieval",
                    "AthenaCharacter:CID_028_Athena_Commando_F",
                    "AthenaCharacter:CID_017_Athena_Commando_M",
                    "AthenaCharacter:CID_030_Athena_Commando_M_Halloween",
                    "AthenaCharacter:CID_029_Athena_Commando_F_Halloween",
                    "AthenaPickaxe:Pickaxe_Lockjaw",
                    "AthenaPickaxe:Pickaxe_ID_013_Teslacoil",
                    "AthenaGlider:Glider_Warthog",
                    "AthenaGlider:Umbrella_Snowflake",
                    "AthenaDance:EID_Floss",
                    "AthenaDance:EID_TakeTheL",
                    "AthenaDance:EID_BestMates",
                    "AthenaDance:EID_Hype",
                    "AthenaDance:EID_GoodVibes",
                    "AthenaDance:EID_RideThePony_Athena"
                ];
            }

            if (pack === "founderspack") {
                ids = [ 
                    "AthenaCharacter:CID_039_Athena_Commando_F_Disco",
                    "AthenaCharacter:CID_035_Athena_Commando_M_Medieval",
                    "AthenaCharacter:CID_032_Athena_Commando_M_Medieval",
                    "AthenaCharacter:CID_033_Athena_Commando_F_Medieval",
                    "AthenaCharacter:CID_032_Athena_Commando_F_Medieval",
                    "AthenaCharacter:CID_028_Athena_Commando_F",
                    "AthenaCharacter:CID_017_Athena_Commando_M",
                    "AthenaCharacter:CID_030_Athena_Commando_M_Halloween",
                    "AthenaCharacter:CID_029_Athena_Commando_F_Halloween",
                    "AthenaPickaxe:Pickaxe_Lockjaw",
                    "AthenaPickaxe:Pickaxe_ID_013_Teslacoil",
                    "AthenaGlider:Glider_Warthog",
                    "AthenaGlider:Umbrella_Snowflake",
                    "AthenaDance:EID_Floss",
                    "AthenaDance:EID_TakeTheL",
                    "AthenaDance:EID_BestMates",
                    "AthenaDance:EID_Hype",
                    "AthenaDance:EID_GoodVibes",
                    "AthenaDance:EID_RideThePony_Athena"
                ];
            }

            const itemsToGive = getItemsFromIds(ids, allItems);

            athena.items = { ...currentItems, ...itemsToGive };

            const giftId = uuid.v4();

            const lootList = Object.keys(itemsToGive).map(key => ({
                itemType: key,
                itemGuid: key,
                quantity: 1
            }));

            commonCore.items[giftId] = {
                templateId: giftBoxType,
                attributes: {
                    fromAccountId: interaction.user.id,
                    lootList: lootList,
                    params: {
                        userMessage: `You received ${formatPackName(pack)}!`
                    },
                    giftedOn: new Date().toISOString()
                },
                quantity: 1
            };

            athena.rvn += 1;
            athena.commandRevision += 1;
            commonCore.rvn += 1;
            commonCore.commandRevision += 1;

            await Profiles.updateOne(
                { accountId: targetUser.accountId },
                {
                    $set: {
                        "profiles.athena": athena,
                        "profiles.common_core": commonCore
                    }
                }
            );

            const profileChanges = [
                {
                    changeType: "itemAdded",
                    itemId: giftId,
                    templateId: giftBoxType
                }
            ];

            const embed = new MessageEmbed()
                .setTitle(`${formatPackName(pack)} Sent!`)
                .setDescription(`Gifted **${formatPackName(pack)}** to **${selectedUser.username}**`)
                .setColor("GREEN");

            await interaction.editReply({ embeds: [embed] });

            if (DM_ENABLED) {
                selectedUser.send({
                    embeds: [
                        new MessageEmbed()
                            .setTitle("🎁 You Got a Gift!")
                            .setDescription(`You received **${formatPackName(pack)}**`)
                            .setColor("BLUE")
                    ]
                }).catch(() => {});
            }

            return {
                profileRevision: commonCore.rvn,
                profileCommandRevision: commonCore.commandRevision,
                profileChanges: profileChanges
            };

        } catch (err) {
            log.error(err);
            return interaction.editReply({ content: "Error." });
        }
    }
};

function getItemsFromIds(ids, allItems) {
    const result = {};
    const keys = Object.keys(allItems.items);
    for (const id of ids) {
        const found = keys.find(k => k.toLowerCase() === id.toLowerCase());
        if (found) result[found] = allItems.items[found];
    }
    return result;
}

function formatPackName(pack) {
    if (pack === "og") return "OG Pack";
    if (pack === "starterpack") return "Starter Pack";
    if (pack === "founderspack") return "Founders Pack";
    return "Pack";
}