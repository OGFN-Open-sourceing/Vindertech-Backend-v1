const { MessageEmbed } = require("discord.js");
const User = require("../../../model/user.js");
const Profiles = require('../../../model/profiles.js');

module.exports = {
    commandInfo: {
        name: "details",
        description: "Retrieves your account info."
    },
    execute: async (interaction) => {
        await interaction.deferReply({ ephemeral: true });

        const user = await User.findOne({ discordId: interaction.user.id }).lean();
        const vbucksamount = await Profiles.findOne({ accountId: user?.accountId });
        const currency = vbucksamount?.profiles.common_core.items["Currency:MtxPurchased"].quantity;
        if (!user) return interaction.editReply({ content: "You do not have a registered account!", ephemeral: true });

        let onlineStatus = global.Clients.some(i => i.accountId == user.accountId);

        let embed = new MessageEmbed()
        .setColor("GREEN")
        .setDescription("These are your account details")
        .setFields(
            { name: 'Username:', value: user.username },
            { name: "Account ID:", value: user.accountId },
            { name: 'Email:', value: `${user.email}` },
            { name: '(â¬‡*click here to review*â¬‡) Password:', value: `||${user.password}||` },
            { name: "Online:", value: `${onlineStatus ? "Yes" : "No"}` },
            { name: "Banned:", value: `${user.banned ? "Yes" : "No"}` },
            { name: "V-Bucks on the account:", value: `${currency} V-Bucks` },
            { name: "Moderator Permission:", value: `${user.moderator ? "True" : "False"}` },
            { name: '(â¬‡*click here to review*â¬‡) Discord ID:', value: `||${user.discordId}||` },
            { name: "Extra Feature credits to:", value: "*Ducki67*"})
        .setTimestamp()
        .setThumbnail(interaction.user.avatarURL())
        .setFooter({
            text: "Alpha OG Fortnite Hosting",
            iconURL: "https://i.imgur.com/9h5cu85.png"
        })

        interaction.editReply({ embeds: [embed], ephemeral: true });
    }
}
