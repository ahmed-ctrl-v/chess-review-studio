Chess Review Studio

Run with Node.js installed:
  Open a terminal in this folder and run node server.js
  Visit http://127.0.0.1:8787

Paste or upload a completed standard chess PGN, or search public Chess.com
and Lichess games. Username search needs internet. Local analysis works offline.
Choose analysis time and select Analyze game. Use the board controls to review.

Stockfish 19 lite single threaded is bundled from stockfish.js 19.0.2.
Stockfish is licensed under GPLv3. See Copying.txt.
Corresponding source and build instructions
https://github.com/nmrugg/stockfish.js/tree/v19.0.2
https://github.com/official-stockfish/Stockfish

Move labels and accuracy are estimates calculated by this app using Stockfish
evaluations. Chess.com uses its own rating methodology. Results can differ.

Study tools
  Show best line opens a large inline variation board with branches.
  Best arrow displays the next engine recommendation on the board.
  Coach notes describe moves and engine continuations.
  Opening explorer uses the bundled Lichess CC0 opening catalog.
  Saved reviews are kept in browser storage. Export PGN includes annotations.
  Use left and right arrow keys to step through a review.

Offline hosting
  Serve the contents of this folder from an HTTPS static host, or use
  node server.js for local use. No build step is required.
  A service worker caches the app after the first successful online visit.
  Username searches require an internet connection.

Rating methodology
  Stockfish scores and WDL estimates drive a local expected-points model.
  PGN player ratings adjust the estimate when available. Classification
  thresholds follow Chess.com's published ranges. Special labels use
  local heuristics for sacrifices, critical moves and threats.
  This is not Chess.com's proprietary CAPS2 or Game Review implementation.
  Move accuracy uses the public Lichess accuracy curve. Game accuracy
  combines a volatility weighted mean and a harmonic mean of move scores.
  See https://lichess.org/page/accuracy for the published approach.
  Public definitions:
  https://support.chess.com/en/articles/8572705-how-are-moves-classified-what-is-a-blunder-or-brilliant-etc
  https://support.chess.com/en/articles/8708970-how-is-accuracy-in-analysis-determined

Opening data attribution is in OPENINGS-LICENSE.txt.

Optional full engine
  The full single-threaded Stockfish engine requires about 99 MB of assets.
  Extract chess-full-engine.zip into this folder, alongside index.html.
  Select Full in the Stockfish engine menu. The full engine is cached for
  offline use after it is first loaded, subject to browser storage limits.
  Its source is covered by the same Stockfish.js GPLv3 distribution above.

Static hosting
  See DEPLOY.txt for GitHub Pages and Cloudflare Pages instructions.

