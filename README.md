# Jävla Award Show 2026

A Miami crime-game themed game show for 2 to 15 friends. Everyone joins one lobby, wins or loses points, then spends those points voting on the awards.

## How a show runs

1. The host opens the site, chooses **Start the show**, then **Host a new lobby**, and sends the invite link.
2. **Prize wheel:** one spin each, one person at a time. The two "?" slices hide the power-ups: clear someone's debt, or steal someone's votes for one award.
3. **Roulette:** seven rounds. Players can bet into debt, down to a limit.
4. **Awards:** the host opens an award and everyone spends points on whoever deserves it. Votes pay off the receiver's debt first. Anyone still in debt can't win, so the award goes to the next most voted.

**Try it alone with bots** plays the same game without a server.

## Changing things

- Wheel slices, rounds, chips and the debt limit: `RULES` at the top of `game.js`
- Starting awards: `categories.js`, or **Awards setup** on the opening page

## Running it

The site and its lobbies run on one Cloudflare Worker (`server/worker.js`), with one Durable Object per lobby.

```
npm install
npm run dev      # play locally
npm test         # game rules
npm run deploy   # publish to Cloudflare
```

A copy hosted elsewhere, such as GitHub Pages, needs the Worker's address in `config.js`. Until then it offers only the bots.

Last year's nomination site is in the git history before the 2026 pull request.
