const { MessageEmbed } = require("discord.js");
const Users = require("../../../model/user.js");

module.exports = {
    commandInfo: {
        name: "lookup",
        description: "Search for a Discord user\'s ID by providing their in-game username.",
        options: [
            {
                name: "user",
                description: "Target username.",
                required: true,
                type: 3
            }
        ]
    },
    execute: async (interaction) => {

    await interaction.deferReply({ ephemeral: true });

    const { options } = interaction;

    const user = await Users.findOne({ username_lower: (options.get("user").value).toLowerCase() }).lean();
    if (!user) return interaction.editReply({ content: "The account username you entered does not exist.", ephemeral: true });

    let onlineStatus = global.Clients.some(i => i.accountId == user.accountId);

    let embed = new MessageEmbed()
    .setColor("RED")
    .setDescription(`**User Information:**\n- **In-Game User ID:** ${user.accountId}\n- **Discord User:** <@${user.discordId}>\n- **Discord ID:** ||${user.discordId}||\n- **In-Game Username:** ${user.username}\n- **Banned:** ${user.banned ? "True" : "False"}\n- **Online:** ${onlineStatus ? "Yes" : "No"}\n- **Moderator Permission:** ${user.moderator ? "True" : "False"}\n- **Extra Feature credits to:** *Ducki67*`)
    .setFooter({
        text: "Alpha OG Fortnite Hosting",
        iconURL: "https://i.imgur.com/9h5cu85.png"
        }) //Reload

    interaction.editReply({ embeds: [embed], ephemeral: true });
    }
}
