# Jävla Award Show 2026

A Miami crime-game themed game show for 2 to 15 players and a host. Everyone who opens the site lands in the same lobby, and wins or loses points on the way to the awards.

## How a show runs

1. Everyone opens the site, chooses **Join the party**, types a name and picks a colour and a hat. The first one in is the host, who runs the show and doesn't play. In the lobby they can hand that over with **Make host**.
2. **Prize wheel:** one spin each, one person at a time. The two "?" slices give a surprise that stays secret until the end.
3. **Roulette:** three rounds. Players can bet into debt, down to a limit.
4. **The horse race:** one 40-second race, the same for everyone. Back a horse, sit out or bet on, even in debt.
5. **Awards:** no spoilers here.

The host moves the show on between these with a button, starting with the stop before the wheel, and can press **Start over** at any time. If the host drops out, a player can press **Take over as host** and run the show until they are back. A show that everyone has left is cleared after ten minutes.

## Changing things

- Punishments for winning an award in debt (gifts are free of them): `JAVLA_PUNISHMENTS` in `categories.js`
- Wheel slices, rounds, chips, horse odds and the debt limit: `RULES` at the top of `game.js`
- Awards, and the clip shown during the award show: `categories.js`
- Colours and hats: `characters.js`

## Running it

The site and its lobbies run on one Cloudflare Worker (`server/worker.js`), with one Durable Object holding the shared lobby.

```
npm install
npm run dev      # play locally
npm test         # game rules
npm run deploy   # publish to Cloudflare
```

A copy hosted elsewhere, such as GitHub Pages, needs the Worker's address in `config.js`.

Last year's nomination site is in the git history before the 2026 pull request.
