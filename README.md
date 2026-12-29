<p align="center"><img src="docs/icon.png" width="96" alt=""></p>
<h1 align="center">Retrospect</h1>
<p align="center">See what went wrong in your finished chess games, in pictures.<br>Free, private, and it runs entirely on your computer.</p>
<p align="center"><a href="#install">Install</a> · <a href="#use-it">Use it</a> · <a href="#good-to-know">Good to know</a> · <a href="PRIVACY.md">Privacy</a></p>

![A mistake shown on the board, with the better move beside it](docs/1-mistake.png)

## Install

Works in Chrome, Edge and Brave on a computer.

1. [Download Retrospect](https://github.com/Aboudi1911/retrospect/archive/refs/heads/main.zip) and unzip it somewhere you will keep it.
2. Open `chrome://extensions` and switch on **Developer mode** in the top right.
3. Press **Load unpacked** and choose the unzipped `retrospect-main` folder.

This download is for those browsers only. Firefox needs its own version, which will be offered through Firefox Add-ons.

A **Retrospect** tab now sits on the right edge of every Chess.com page.

**To update:** download it again, replace the old folder, and press the reload arrow on Retrospect in `chrome://extensions`.

## Use it

1. **Finish a game.** The panel slides out by itself.
2. **Tap your name.** Only the first time.
3. **Wait for the review.** Chess.com can take a few minutes to list a new game. If you see **Find my game**, press it and pick the game.

Then press **My mistakes**, or **From the start** to walk through every move.

| To do this | Do this |
| --- | --- |
| Step through moves | `←` and `→`, or drag along the graph |
| See why a move was bad | **Watch why** |
| See the better move | **Show on board** |
| Find a better move yourself | **Try it** |
| Review an older game | **Other games** |
| Review a game against a bot | Copy its PGN from Chess.com, then **Paste a game instead** |
| Change the colours | The cog |
| Hide or show Retrospect | Its toolbar icon |

| | |
| --- | --- |
| ![Accuracy and move counts for both players](docs/2-overview.png) | ![The better move on the board](docs/3-better-move.png) |

## Good to know

- **Finished games only.** It gives no help during play, and pauses while you have a Daily game running. It can't see a live game in another tab, so finish that first.
- **Public games only.** Games come from Chess.com's published data. It never clicks on or copies from the page. It only notices that the end-of-game pop-up has appeared.
- **Its own accuracy score.** It uses Lichess's published formula, so the number differs from Chess.com's.
- **No AI, account or tracking.** The Stockfish engine runs on your computer. See [Privacy](PRIVACY.md).

## Credits

Free software under the [GPLv3](LICENSE.txt). Built with Stockfish, chess.js, Cburnett's chess pieces, Phosphor Icons and the Inter font: [full credits and licences](licences/THIRD-PARTY.txt).

Compatible with Chess.com. Not affiliated with or endorsed by Chess.com.
