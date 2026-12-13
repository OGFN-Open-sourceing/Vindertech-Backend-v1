const { MessageEmbed } = require("discord.js");
const functions = require("../../../structs/functions.js");
const User = require("../../../model/user.js");
const log = require("../../../structs/log.js");
const crypto = require("crypto");

const DOMAINS = ["@gmail.com", "@backend.dev", "@ogfnbackend.xyz"];

module.exports = {
    commandInfo: {
        name: "createhostaccount",
        description: "Creates a custom host account for backend hosting.",
        options: [
            {
                name: "username",
                description: "Base username for the host account",
                type: "STRING",
                required: true
            }
        ]
    },

    execute: async (interaction) => {
        await interaction.deferReply({ ephemeral: true });

        try {
            const serverOwnerId = interaction.guild?.ownerId;
            if (!serverOwnerId || interaction.user.id !== serverOwnerId) {
                return interaction.editReply({
                    content: "Only the server owner can execute this command.",
                    ephemeral: true
                });
            }

            let baseUsername = interaction.options?.getString("username")?.trim();
            if (!baseUsername || baseUsername.length < 3) {
                return interaction.editReply({
                    content: "Username must be at least 3 characters.",
                    ephemeral: true
                });
            }

            let finalUsername = baseUsername;
            let finalEmail;
            let tries = 0;

            while (tries < 50) { // safety max loop
                const randomDomain = DOMAINS[Math.floor(Math.random() * DOMAINS.length)];
                finalEmail = `${finalUsername.toLowerCase()}${randomDomain}`;

                const existingUser = await User.findOne({
                    $or: [
                        { username: finalUsername },
                        { email: finalEmail }
                    ]
                });

                if (!existingUser) break;

                tries++;
                finalUsername = `${baseUsername}${tries}`;
            }

            if (tries >= 50) {
                return interaction.editReply({
                    content: "Could not create a unique username/email after 50 tries. Try a different base username.",
                    ephemeral: true
                });
            }

            const plainPassword = generateRandomPassword(16);
            const hashedPassword = hashPassword(plainPassword);

            const resp = await functions.registerUser(
                null,
                finalUsername,
                finalEmail,
                hashedPassword
            );

            if (resp.status >= 400) {
                return interaction.editReply({
                    content: resp.message || "Backend rejected the request.",
                    ephemeral: true
                });
            }

            const dmEmbed = new MessageEmbed()
                .setColor("#56ff00")
                .setTitle("Host Account Created Successfully")
                .addFields(
                    { name: "Username", value: `\`\`\`${finalUsername}\`\`\`` },
                    { name: "Email", value: `\`\`\`${finalEmail}\`\`\`` },
                    { name: "Password", value: `\`\`\`${plainPassword}\`\`\`` }
                )
                .setTimestamp()
                .setFooter({
                    text: "Reload Backend",
                    iconURL: "https://i.imgur.com/9h5cu85.png"
                });

            await interaction.user.send({ embeds: [dmEmbed] });

            await interaction.editReply({
                content: `âś… Host account created successfully as **${finalUsername}**. Credentials sent to your đź“©DMs.`,
                ephemeral: true
            });

            log.DiscordCommand(
                `Command (/createhostaccount) used by (${interaction.user.id}) \n - Host Account: \n  Username -> (${finalUsername}) \n  Email -> (${finalEmail}) \n  Password -> (${plainPassword})`
            );

        } catch (error) {
            log.error(error);
            return interaction.editReply({
                content: "An unexpected error occurred while creating the host account.",
                ephemeral: true
            });
        }
    }
};

function generateRandomPassword(length) {
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*_+<>?";
    let password = "";
    for (let i = 0; i < length; i++) {
        password += charset[Math.floor(Math.random() * charset.length)];
    }
    return password;
}

function hashPassword(password) {
    return crypto.createHash("sha256").update(password).digest("hex");
}
