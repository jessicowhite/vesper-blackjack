# Vesper Blackjack

**[Open Vesper in your browser](https://jessicowhite.github.io/vesper-blackjack/)**

Vesper is a blackjack practice and hand-review app. The live version opens instantly with no installation. Session data stays in your browser. The live site and local file have separate histories.

For offline use, download the repository from **Code → Download ZIP**, extract it, and open [Vesper.html](outputs/Vesper.html).

## Enter a hand

1. Choose a game under **Rules**. Use **Add to table** to set the number of seats and select yours. Count a shared card only once.
2. Enter each player's first card, the dealer upcard, then each player's second card. Follow the highlighted seat.
3. Type a rank to hit. Use **1** or **A** for an ace, **0** or **T** for ten, **2–9**, **J**, **Q**, and **K** for the other ranks. Press **U** to undo. Enter activates the focused button.
4. Use **New round** to keep the count. Choose **New shoe** after a shuffle.

**Combined** highlights the play with the highest estimated return using the remaining card mix. Basic strategy and the Hi-Lo true count estimate appear alongside it. The Golden Rule flashes a Stand reminder on 12 and 13. It never changes the selected play. A partial shoe falls back to Basic.

## Join a table already in play

Select **Join mid-shoe** below the keypad. On an empty table, tracking starts immediately at zero. If you already entered cards from this shoe, select **Keep these cards**. Choose **Start at zero** when switching tables. Both keep your game, original deck count, seats and rules. **U** undoes the change.

The observed count starts with your first entry. Leaving the original number of decks in place lets the estimate include missed discards among the unseen cards. For example, after seeing 52 cards in an eight-deck game, a +7 observed count gives an estimated +1.00 per unseen deck, even if several decks were dealt before you arrived. Vesper cannot recover the dealer’s actual running count or shoe depth. Combined and the rank forecasts use the same unseen pool.

Choose **New round** between hands and **New shoe** when you see a shuffle. The latter leaves mid-shoe mode and restarts full tracking at zero. **Partial shoe** remains available to pause estimates if you lose track.

## Read the top three ranks

**Card odds** updates with each entry. **Dealer hole card** estimates the face-down card. **Next draw** estimates the next fresh card. Each row shows up to three ranks and the total chance of seeing one of those ranks. Ties follow keypad order. Open **Basic strategy** to see the chart.

**72% coverage** lists the fewest ranks whose combined probability reaches at least 72% for the active forecast. The list updates after each entry. On a fresh shoe, three ranks cover 23.08% and the list needs ten ranks to reach 76.92%. Tap the total in either forecast row for all possible ranks, cumulative odds and resulting hand totals. The table marks the first row that reaches 72%. Select **Shoe** to see the remaining count for each rank.

On a replay of 1,040,095 simulated fresh draws, the three most likely ranks covered 25.85%, the nine most likely ranks covered 72.61%, and the adaptive list covered 75.57% (786,032 draws). The adaptive list included eight ranks on 365 draws, nine on 625,371 and ten on 414,359. The higher coverage comes from including more ranks. The forecast probabilities and playing strategy are unchanged.

Follow the arrow for the next card entry. **If you hit** previews the resulting hand for each displayed rank. **Dealer flip** shows which hidden ranks are most likely when the dealer turns the card over. The totals in the dealer row belong to the dealer. Use the compact view button to see heads-up hands side by side with the forecasts and keypad.

The model counts unseen copies of each rank, including the hidden card. A 10, jack, queen and king are four different ranks. Hi-Lo comes from the same cards, so the forecast counts that information once. The two rows can match until a peek rules out blackjack. Tap **Peek clear?** to confirm a negative check. With the appropriate peek rule enabled, the app assumes a clear check after a player acts. Tap **No blackjack** to undo that assumption.

After a clear check, the hole card probabilities exclude ranks that would give the dealer blackjack. For each rank, the next draw probability is its remaining count minus its probability of being the hole card, divided by the number of unseen cards minus one. This averages over all possible hidden cards without looking ahead. The model assumes a fair shuffle and a complete record. Partial shoe mode hides these estimates.

In the saved simulation, the three displayed ranks included 2,648 of 10,000 opening hole cards before any dealer check and 1,605 of 6,019 cards drawn on Combined hits. Most draws fell outside the top three. These are simulated frequencies, and the odds panel does not change the recommended play.

An independent check used 512 newly shuffled eight-deck shoes. Each card was forecast before it was exposed, up to a random cut around halfway through each shoe. The average top-three forecast was 25.84%. The actual rank appeared in the top three on 27,614 of 106,286 draws (25.98%). Always displaying A, 2 and 3 would have covered 24,514 draws (23.06%). This check measures rank prediction only. It does not measure profit.

## Score the forecasts

Open **Scores** beside **Exposed** under **Card odds**. Each time you enter a card, Vesper saves the forecast that was on screen and checks it against that card. The panel shows how often the top three and the wide 72% list matched, next to the rate the forecasts expected. Select the panel to split the results by recipient. Cards entered after **Join mid-shoe** are listed separately.

Short runs swing a lot. After 400 cards, a gap of about four points either way is normal luck. Undo removes the score with the card. **Other cards** and partial shoes are not scored, and cards entered before this feature have no saved forecast. Totals carry over to a new shoe until you select **Reset scores**. Scores never change the plays or the forecasts.

## Review the simulation

Open [the 10,000-round review](outputs/Vesper-Review.html) locally to inspect hit decisions and outcomes. The [audit archive](outputs/Vesper-Audit.zip) contains the historical app, simulation script, seed, and CSV logs. The historical default forced Stand on 12 and 13. Combined tied True Count for the best result in that sample, and all four methods lost chips.

The simulation assumes heads-up Infinite Free Bet with eight decks and a cut between roughly 45% and 55%. The cut range models an observed midpoint. Results depend on the rule assumptions and the cards dealt.

## Development

Edit the HTML, CSS, and JavaScript in `work/`. The build creates the offline file and an identical `docs/index.html`. GitHub Pages publishes the `docs/` folder on `main`. Run these commands from the repository root with Python 3, Chrome, and Node.js installed.

```powershell
python work/build.py
python -m pip install playwright pillow
python work/verify.py
python work/decisiontest.py
python work/goldtest.py
python work/coachtest.py
python work/test_forecast.py
python work/test_join.py
python work/test_scores.py
node work/odds-test.cjs
node work/odds-test.cjs --benchmark
```

To simulate the current default, run `node work/simulate.cjs outputs/Vesper.html 3346506926 work`. This writes `work/run.json`. A changed default can consume different cards, so use the archived snapshot and its instructions to reproduce the historical comparison. Run `node work/odds-test.cjs path/to/run.json` on that historical log to check the forecast results. Only run the simulator with trusted app files because it executes their JavaScript.
