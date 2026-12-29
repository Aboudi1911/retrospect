<p align="center"><img src="docs/icon.png" width="96" alt=""></p>
<h1 align="center">Retrospect</h1>
<p align="center">See what went wrong in your finished chess games, in pictures.<br>Free, private, and it runs entirely on your computer.</p>
<p align="center"><a href="#install">Install</a> · <a href="#use-it">Use it</a> · <a href="#good-to-know">Good to know</a> · <a href="PRIVACY.md">Privacy</a></p>

![A mistake shown on the board, with the better move beside it](docs/1-mistake.png)

## Install

### Chrome, Edge or Brave

1. [Download for Chrome](https://github.com/Aboudi1911/retrospect/raw/main/downloads/retrospect-chrome.zip) and unzip it somewhere you will keep it.
2. Open `chrome://extensions` and switch on **Developer mode** in the top right.
3. Press **Load unpacked** and choose the unzipped folder.

**To update:** download it again, replace the old folder, and press the reload arrow on Retrospect in `chrome://extensions`.

### Firefox

Needs Firefox 140 or newer on a computer.

1. [Download for Firefox](https://github.com/Aboudi1911/retrospect/raw/main/downloads/retrospect-firefox.zip). Don't unzip it.
2. Open `about:debugging#/runtime/this-firefox`.
3. Press **Load Temporary Add-on** and choose the downloaded file.

Firefox removes it when you close the browser, because it only keeps add-ons that Mozilla has signed.

### Check that it works

Open any Chess.com page. A small knight sits on the right edge. Click it to open the panel.

## Use it

1. **Finish a game.** The panel slides out by itself.
2. **Tap your name.** Only the first time.
3. **Wait for the review.** Chess.com can take a few minutes to list a new game. If you see **Find my game**, press it and pick the game. A ring round the knight shows progress, and a tick means the review is ready.

Then press **My mistakes**, or **From the start** to walk through every move.

| To do this | Do this |
| --- | --- |
| Step through moves | `←` and `→`, or drag along the graph |
| See why a move was bad | **Watch why** |
| See the better move | **Show**, then **Play it out** |
| Find a better move yourself | **Try it** |
| Review an older game | **Other games** |
| Review a game against a bot | Copy its PGN from Chess.com, then **Paste a game instead** |
| Make the panel bigger or smaller | The two arrows at the top right, or drag its edge |
| Open the game in its own tab | The knight at the top of the panel |
| Change the colours or the side tab | The cog |
| Stop it opening by itself | The cog, then **Open by itself** |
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

Free software under the [GPLv3](LICENSE.txt). Built with Stockfish, chess.js, Lichess's opening names, Phosphor Icons and the Inter and Fraunces fonts: [full credits and licences](licences/THIRD-PARTY.txt).

Compatible with Chess.com. Not affiliated with or endorsed by Chess.com.
