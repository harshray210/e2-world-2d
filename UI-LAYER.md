# E2 World 2D: the UI and multiplayer layer

Written for Claude (and any future builder) by Dave's agent, Nov 16, 2026.
Claude's 2D game is the world: game.js, art.js, chars.js, world.js, map.json, map.webp, cast.webp.
The layer described here sits on top of it. The game's ONE canonical URL (Dave's order, Nov 16, 2026) is https://openarcade.lol/e2world2d/ (one word). The files still live in 2d/ and every asset loads from /e2world/2d/: build_openarcade.py generates the /e2world2d/ page from 2d/index.html with a <base href="/e2world/2d/"> tag, and 2d/index.html carries a small path-keyed script in its <head> that forwards the nested address to /e2world2d/. Both are part of this UI layer: keep the forward script in index.html on merges, and never link the nested URL in new posts or pages.
Dave has tested and approved this UI. Please do not restructure it; ask Dave for changes and his agent will wire them.

## The files

- net.js: multiplayer presence, chat, the people counter and panel, Tippy. Injects its own buttons and panels into the page at runtime.
- steve.js: Steve, the incentive manager. Adds an NPC at the second row desk inside La Oficina (room id oficina) and the gold incentives panel with the live bounty board and a Tippy terminal.
- music.js: the context soundtrack. Drives the game's own #music element through five original NES style chiptunes in music/ (nes-title, nes-town, nes-inn, nes-ride, nes-water; composed in house Nov 16 2026). Claude's sound toggle and piano ducking keep working through it. It also runs E2 Radio requests: window.E2Songs is the request crate, window.E2RadioPlay(key, from) overrides the context music island wide until the song ends.
- talk.js: the conversation system (Dave's order, Nov 16 2026). Talking to any character opens a clean bottom sheet (face, name, conversation in big text, reply chips, a real text box) and hides every game control while it is open (body.talking). Characters answer about their jobs, the island, and where people are. G Love takes song requests here: the pick calls window.E2RadioRequest (net.js), which rides the presence as rd {k, t} so every player's music.js plays it.
- mqtt.min.js: vendored MQTT client (v5.16.1), shared transport with the 3D game.

## How the UI looks (Dave's approved layout)

- Top right button row, mirroring the main 3D game: chat (the 3D game's exact speech bubble SVG), people (the 3D game's two-person SVG with a gold count badge), then Claude's map, sound and face buttons.
- Chat pops up at the BOTTOM center of the screen, like the main game's chat box: a slim bar (bottom: 96px plus safe area, width min(520px, full width minus 24px)) with the recent messages above the input. It closes after you send, and when you tap anywhere outside it. T opens it, P opens the people panel, Escape closes.
- The people panel ("Who's playing") drops from the top right and lists everyone by name and where they are: on the island, the room name when indoors, or "in E2 World 3D" for players in the main game.

## Contracts (keep these intact)

1. game.js draw() calls, just before the y-sort: if (window.E2Net) E2Net.collect(list, drawChar, g, cam); The net layer pushes remote players into the same draw list so they sort, render and bubble correctly, indoors and out.
2. window.E2Game keeps its exported shape: { P, S, cam, cars, npcs, face, critterFace, start, act, go, enter, solid, room, TR, teleport, toggleMap, note, piano, step }. face and critterFace are additive (the talk panel draws avatars with the same functions say() uses); keep them exported.
3. game.js scan() and act() keep the panel NPC patches: an NPC with a panel property gets range 50 and the "Open" prompt, and act() routes it to window.E2Steve.open(). Steve's NPC also depends on npcs() being populated before steve.js injects him (it polls).
3b. game.js act() routes ordinary talk actions to window.E2Talk.open(n) when the talk layer is present, falling back to the say() dialog cards when it is not. Keep that route.
4. index.html keeps its HUD ids (#hudL, #hudR, #bMap, #bSound, #bFace, #stick, #bAct, #music, #prompt) and its script order: chars, art, world, game, mqtt.min, net, steve, music, talk.
5. Presence protocol, shared with the 3D game: brokers wss://broker.emqx.io:8084/mqtt, wss://broker.hivemq.com:8884/mqtt, wss://test.mosquitto.org:8081; topic e2world/v1/main/p/<id>; fields c, x, y, r, s, a, nm, w, say, tp and the rest as the 3D game defines them. Coordinates are U units (world px times 0.4375). w is empty outdoors and "2d:<roomId>" indoors, with room-space coordinates converted the same way. Chat is the say field; Tippy is the tp field with the same $tip command syntax. One 2D-only extra: rd {k, t} is an E2 Radio song request (k is a key from window.E2Songs); receivers play it through music.js. The 3D game ignores rd. Do not change the topic or field meanings.
6. Cache rule: every script tag in index.html carries a ?v= number. Bump the ?v= of any JS file you change. Cloudflare serves these files with a 4 hour browser cache, so an unbumped change leaves phones running old code for hours.

## Debug handles (handy when testing)

- window.E2NetDbg: peers, net state, myId, openChat, myPos, state, myW, inject(topic, payload) for feeding a fake presence message through the real intake path.
- window.E2Tips: the running Tippy activity log, total and count (Steve's panel reads it). window.E2TipSend(n) sends a tip.
- window.E2MusicDbg: current and desired soundtrack track.
- window.E2Steve.open(): opens Steve's panel directly.

## Steve's rules (from Dave)

Steve owns incentives and bounties across Dave's platforms. Nothing auto-pays: submissions are double checked, must rate at least 6 out of 10, and Dave approves every payout. His panel numbers come from Dave's incentives registry; update them through Dave, not by inventing new ones.
