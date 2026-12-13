# Vindertech Backend (V1)

This is the old backend I ran for **Alpha OGFN** before I rewrote everything. It's a heavily
modded fork of [Reload Backend](https://github.com/Project-Reload/Reload-Backend), written in
plain JavaScript (Node, Express, MongoDB).

I used it for over a year. It doesn't get updates anymore, so I'm putting it out instead of
letting it rot on my drive.

> **Read this first:** don't use Reload (or this) as the base for a real production server.
> It works, and you can learn a lot from it, but the codebase is held together with tape. Lots
> of silent fallbacks, copy-pasted handlers and one huge `mcp.js`. Treat it as a learning
> resource, not a foundation. That's exactly why I moved on to a full rewrite (Vindertech V2).

---

## What it can do

- **Lobby support from 1.7.2 up to around Season 27 (27.11)**, with the right content pages,
  timeline events and backgrounds for most seasons in between
- **Arena and tournaments:** arena playlists, hype points, divisions, leaderboards and
  competitive entries in Discovery for 26.30 and 27.11
- **Discovery** for newer builds (Nexa-style panels), including the 26.30 and 27.11 fixes
- **Timeline stages:** the 13.40 water levels and the 27.11 Rufus map stages, set in the config
- **Locker and shop** with category fixes for 27.11, gift boxes, V-Bucks packs and an auto
  rotating item shop (v2) that posts to a Discord webhook
- **Early build work (1.7.2 to 2.5):** legacy matchmaking that reaches `Play` on 1.11,
  XMPP over raw TCP on port 5222 next to the WebSocket one, and SASL fixes for old clients
- **Game server registry** (`gssmm`) so dedicated servers can report themselves to matchmaking
- **Discord bot** with host accounts, packs, leaderboards and account details
- **Launcher API** for a WPF launcher, including a Discord login flow
- Everything Reload already had: friends, parties, XMPP chat, Save the World profiles,
  cloud storage, battle pass and more

None of it is perfect. Some of the newer-season stuff only half works, see the issues below.

## Setup

You need **Node 18+** and **MongoDB** running locally.

```powershell
cd Reload-Backend-main
npm install
node index.js
```

Or run `install_packages.bat` and then `start.bat`.

Before starting, open `Reload-Backend-main/Config/config.json` and fill in what you need. Every
token, secret and webhook in there is blank on purpose:

| Key | What it's for |
|-|-|
| `discord.bot_token` | The Discord bot (or set `bUseDiscordBot` to `false`) |
| `Website.clientId` / `clientSecret` | Discord OAuth for the website |
| `launcherDiscord` | Discord OAuth for the launcher login |
| `bItemShopWebhook` | Where the item shop gets posted |
| `moderators` | Discord user IDs allowed to use admin commands |
| `gameServerIP` | Your game servers as `ip:port:playlist` |

Default ports: `3551` HTTP, `80` matchmaker and XMPP WebSocket, `5222` XMPP TCP, `100` website.

## Known issues

These were still open when I stopped working on it:

- Discovery panels load on some builds but the UI shows them empty
- 27.11 can still throw "Validation Failed. [category] field(s) is missing." when saving the locker
- S1 and S2 queues can sit at "Waiting for players" if the client never asks for a ticket
- Some S1 sessions fail to connect to chat
- Arena MMR and division progression were never finished

## History

Short version of how this thing grew, from the commit log:

- **Before Jan 2026:** it ran locally as a modded Reload for a good while before it ever
  hit GitHub.
- **Jan 2026:** moved it to GitHub.
- **Feb 2026:** the big push. Started on Season 1 (XMPP over TCP and matchmaking for builds
  under 2.5), got 1.11 to `Play`, fixed a bunch of early build crashes, then switched to 26.30
  and 27.11 for Discovery and arena. Added timeline stages, tournament images and a short-lived
  terminal UI that I removed again the same day.
- **Mar 2026:** item shop work.
- **Apr to May 2026:** a reset to a clean base after matchmaking changes broke things, arena
  playlist fixes for 26.30 and 27.11, Season 27 compatibility work, the launcher login with
  Discord, and a fix for early build endpoints crashing.

After that I started Vindertech V2 from scratch in TypeScript, and this repo stopped
getting changes.

## Credits

- [Project Reload](https://github.com/Project-Reload/Reload-Backend) and **Burlone**, for the
  backend this is built on
- [Lawin](https://github.com/Lawin0129), for the original base Reload builds on
- Nexa, for the Discovery panel layout and some timeline data I matched

Licensed under the BSD 3-Clause License, same as Reload. See
[`Reload-Backend-main/LICENSE`](Reload-Backend-main/LICENSE). The original Reload readme is in
[`Reload-Backend-main/RELAOD README.md`](Reload-Backend-main/RELAOD%20README.md).

Not affiliated with Epic Games.
