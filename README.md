# TowersOfBabble-WordFinder
A local tool which helps you find words to play in Towers of Babble. [https://store.steampowered.com/app/4984400/Towers_of_Babble/]

## Local development

Use Node.js 26 and npm. Run `npm ci` once, then `npm start` and open
http://127.0.0.1:4173. The app builds locally and runs offline after installation.
Use `npm run build` for type checking and bundling and `npm test` for tests.
Integration tests use the installed game and skip when its directory is absent.

The default location is `Towers of Babble/TowersOfBabble_Data/StreamingAssets`.
Override it with `BABBLE_ASSETS="/path/to/StreamingAssets" npm start`.
Reload data rereads the JSON and text files. A failed reload keeps the last successful snapshot.
Game assets are excluded from Git.

## Searches

- Leave the rack empty in browse mode for the full catalog. AX? uses one wildcard.
  Missing allowance adds extra unsupplied letters after wildcards. Unused tiles are fine.
- Fixed positions use dots for rack slots, e.g. XE plus A.. matches AXE.
  Extra board letters instead join the rack in any order. These are finder conveniences.
- For a meta-word enter a full straight line left to right or top to bottom.
  Each dot needs a building. Choose a line and individual builds to check their combined
  tile cost. The check assumes no refills. It does not simulate placement or resources.
- Required letters count repetitions. Repeat yes requires any repeated letter.
  Vowels are AEIOU. Use minimum scrabble for a point threshold. Filters combine
  across fields. Click a result for raw stats, effects and definition.
- Searches update automatically. Expand Filters above the table to narrow results. Pages contain 50 matches.

## Interpretation

The installed UnitDatabase loader excludes blacklist entries. The database flag
means a non-blacklisted unit, not a guarantee of playability in a particular level.
Two-letter units remain visible as uncertain because the help describes a three-letter
minimum. Suggestion and queryOnly flags reflect the plain and q: suggestion lists.
Cursed, quest and nounMod are list memberships. No external dictionary is used.

MetaWords checks runs of at least three eligible structures using their first letters.
Suggestions use towers and harvesters of at least three letters. Special cursed
previews outside units.json, live board eligibility, level state, stat scaling and
balance adjustments are not simulated. Numeric filters use raw unit values.
