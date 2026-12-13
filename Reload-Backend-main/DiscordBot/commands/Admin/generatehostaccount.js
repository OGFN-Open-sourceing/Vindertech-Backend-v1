const { MessageEmbed } = require("discord.js");
const functions = require("../../../structs/functions.js");
const User = require("../../../model/user.js");
const log = require("../../../structs/log.js");

module.exports = {
    commandInfo: {
        name: "generatehostaccount",
        description: "Generates (1) host account for the Backend to host with."
    },
    execute: async (interaction) => {
        await interaction.deferReply({ ephemeral: true });

        const serverOwnerId = interaction.guild.ownerId;

        if (interaction.user.id !== serverOwnerId) {
            return interaction.editReply({
                content: "Only the server owner can execute this command.",
                ephemeral: true
            });
        }

        const existingHostAccount = await User.findOne({ email: "hostaccount@alphafn.com" });

        if (existingHostAccount) {
            log.DiscordCommand(`Command (/generatehostaccount) was used by: ${interaction.user.id}\nStatus: Response message!`)
            return interaction.editReply({
                content: "A host account has already been created.",
                ephemeral: true
                
            });
        }

        const username = "hostaccount";
        const email = "hostaccount@alphafn.com";
        const password = generateRandomPassword(12);

        try {
            await functions.registerUser(null, username, email, password).then(async (resp) => {
                let embed = new MessageEmbed()
                    .setColor(resp.status >= 400 ? "#ff0000" : "#56ff00")
                    .addFields(
                        { name: "Message", value: resp.message },
                        { name: "Username", value: `\`\`\`${username}\`\`\`` },
                        { name: "Email", value: `\`\`\`${email}\`\`\`` },
                        { name: "Password", value: `\`\`\`${password}\`\`\`` },
                    )
                    .setTimestamp()
                    .setFooter({
                        text: "Vindertech Backend",
                        iconURL: "https://i.imgur.com/9h5cu85.png"
                    });
                    log.DiscordCommand(`Command (/generatehostaccount) was used by: (${interaction.user.id})\n - Host account: \nUsername -> (${username}) \n DefaultEmail -> (${email}) \n Password -> (${password})`)

                if (resp.status >= 400) {
                    log.DiscordCommand(`Command (/generatehostaccount) was used by: (${interaction.user.id})\n Respond Status >> ${resp.status}`)

                    return interaction.editReply({ embeds: [embed], ephemeral: true });
                    
                }

                await interaction.editReply({
                    embeds: [embed],
                    ephemeral: true
                });
            });
        } catch (error) {
            log.error(error);
            log.DiscordCommand(`Command (/generatehostaccount) was used by: ${interaction.user.id}\nStatus: Sent Error message!`)
            return interaction.editReply({
                content: "An error occurred while creating the host account.",
                ephemeral: true
            });
        }
    }
};

function generateRandomPassword(length) {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*_+<>?";
    let password = "";
    for (let i = 0; i < length; i++) {
        const randomIndex = Math.floor(Math.random() * charset.length);
        password += charset[randomIndex];
    }
    return password;
}

