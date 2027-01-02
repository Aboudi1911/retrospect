<h1 align="center"><img src="docs/banner.png" alt="Retrospect"></h1>
<p align="center">Look back at your game, in pictures.<br>Free, private, and it runs entirely on your computer.</p>
<p align="center"><a href="https://github.com/Aboudi1911/retrospect/raw/main/downloads/retrospect-chrome.zip"><img src="docs/button-chrome.svg" width="260" alt="Download for Chrome. Store review pending"></a>&nbsp;&nbsp;<a href="https://github.com/Aboudi1911/retrospect/raw/main/downloads/retrospect-firefox.zip"><img src="docs/button-firefox.svg" width="260" alt="Download for Firefox. Store review pending"></a></p>
<p align="center"><a href="#install">Install</a> · <a href="#use-it">Use it</a> · <a href="#good-to-know">Good to know</a> · <a href="PRIVACY.md">Privacy</a></p>

![A blunder shown on the board, with what it cost beside it](showcase/computer/2-mistake.png)

## Install

The buttons above download the extension. Until the stores finish their review, add it by hand:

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

Open any Chess.com or Lichess page. A small knight sits on the right edge. Click it to open the panel.

## Use it

1. **Finish a game.** The panel slides out by itself.
2. **Tap your name.** Only the first time.
3. **Wait for the review.** Lichess games are ready almost at once. Chess.com can take a few minutes to list a new game. If you see **Find my game**, press it and pick the game. A ring round the knight shows progress, and a tick means the review is ready.

Then press **My mistakes**, or **From the start** to walk through every move.

| To do this | Do this |
| --- | --- |
| Step through moves | `←` and `→`, or drag along the graph |
| See why a move was bad | **Watch why** |
| Jump to the move that decided the game | **Where it turned** |
| See the best move at any point | **Best move** |
| See how it would have gone | **Play it out**, once the best move is showing |
| Find a better move yourself | **Try it** |
| Review an older game | **Other games** |
| Practise your own mistakes, puzzles and endgames | **Other games**, then **Practice** |
| Play against the computer, or a friend beside you | **Other games**, then **Play a game** |
| Send a game to a friend | **Share**, under the results |
| Make a short video of a great move or checkmate | **Share clip** on that move, or **Share** under the results |
| Review a game against a bot | [Paste its PGN](#find-a-pgn), or turn on [Import from the page](#import-from-the-page) |
| Make the panel bigger or smaller | The two arrows at the top right, or drag its edge |
| Open the Retrospect website | The knight and name at the top of the panel |
| Change the colours or the side tab | The cog |
| Stop it opening by itself | The cog, then **Open by itself** |
| Hide or show Retrospect | Its toolbar icon |

| | |
| --- | --- |
| ![Accuracy and move counts for both players](showcase/computer/1-results.png) | ![The better move on the board](showcase/computer/3-best-move.png) |
| ![Practice, made from your own games](showcase/computer/4-practice.png) | ![The themes in Settings](showcase/computer/6-settings.png) |

### On your phone

Nothing to install: open [aboudirazzo.uk/retrospect](https://aboudirazzo.uk/retrospect/). You don't need an account to try it.

<p align="center"><a href="showcase/clip/clip.mp4"><img src="showcase/clip/clip.gif" width="280" alt="Winning a famous game in two moves, then a warning before losing the queen"></a></p>

| | | | |
| --- | --- | --- | --- |
| ![The first screen, with your latest game](showcase/phone/1-home.png) | ![The results of a game](showcase/phone/3-results.png) | ![The better move on the board](showcase/phone/5-best-move.png) | ![Your chess personality](showcase/phone/7-how-you-play.png) |

More in the [showcase folder](showcase).

### Find a PGN

A PGN is the text of a game. To copy one from Chess.com:

1. Open the finished game.
2. Press the **Share** icon below the moves.
3. Choose **PGN**, and tick the clock if you want move times.
4. Copy the text. In Retrospect, open **Paste a game instead**, paste it and press **Look**.

### Import from the page

For Chess.com only. This reviews a game as soon as it ends, bots included, without waiting for Chess.com to list it. It is **off** until you turn it on in Settings, under **At your own risk**.

> [!WARNING]
> It presses Share on the Chess.com page for you and copies the finished game. [Chess.com's user agreement](https://www.chess.com/legal/user-agreement) bans automated tools that copy from its site, so Chess.com could limit or close your account. You use it at your own risk.

Once it is on, press **Analyse** after a game, or switch on **Analyse automatically**. Turn it off again in the same place.

## Good to know

- **Finished games only.** It gives no help during play, and pauses while you have a Chess.com Daily game or any Lichess game running. It can't see a live Chess.com game in another tab, so finish that first.
- **Public games by default.** Games come from the public data of Chess.com and Lichess. Unless you turn on [Import from the page](#import-from-the-page), it never clicks on or copies from the page. It only notices that the end-of-game pop-up has appeared.
- **Its own accuracy score.** It uses Lichess's published formula, so the number differs from Chess.com's.
- **No AI, account or tracking.** The Stockfish engine runs on your computer. See [Privacy](PRIVACY.md).

## Credits

Free software under the [GPLv3](LICENSE.txt). Built with Stockfish, chess.js, Lichess's puzzles and opening names, Phosphor Icons and the Inter and Fraunces fonts: [full credits and licences](licences/THIRD-PARTY.txt).

Works with Chess.com and Lichess. Not affiliated with or endorsed by either.
