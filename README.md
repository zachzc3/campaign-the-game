# Campaign: The Game — Version 5.1

Tabletop Edition starts on an 80-space board with 63 endorsements, 14 regional property sets and four airports, and a third travel die. Every state is winner-take-all. California, Texas, Florida, New York, Illinois and Pennsylvania have a governor and two city mayors; whoever holds the most of them gets all of the state’s electoral votes, and the governor breaks a three-way split. Custom setup lets you disable the gold Campaign Die or play the original 80-space Legacy board. Older saves continue on Legacy.

A political strategy board game by **Zachary Cortez**. Serve this directory over HTTP or use the standalone HTML build for solo and pass-and-play games.

## Choosing a campaign

- **Quick Play** uses 40 stops and one Casual opponent. Both candidates move clockwise by the full roll, with no detours or flights. A single endorsement wins every state listed on its stop. All 538 votes count and the target is 270. If nobody gets there in 30 rounds, the most votes wins. Quick Play games saved before this limit continue without one.
- **Full Campaign** races to 270. Blitz keeps the same board and target with three starting endorsements and 45 rounds.
- **Road to the White House** runs eight elections from City Council to re-election. Local campaigns use the national board as a support meter with shorter deadlines and smaller targets. Winning advances the career. Losing allows another run. Funds, allies, past investigations and rival grudges carry forward.
- **Full Campaign → Advanced** enables eight staff roles, travel upgrades, timed debates, local events, ethics reviews, Election Central and the scenario deck. Choose from eleven formats and nine election years. The 1960 scenario has 537 votes and keeps the game target of 270. The fictional 2028 scenario uses the 2024 allocation.
- **Character editor** changes a candidate's looks from the pencil on their face in Full Campaign setup. Edits are saved in the browser and used in every mode. Each player can also pick one of ten colors there.
- **Candidate studio** saves a portrait, campaign button and slogan for the first human candidate. Music is optional.
- **Presidential Library** stores up to 80 election maps, local rankings, achievements and the last completed series. Download a result as an SVG. Saves and the library are specific to the browser and site. Switching between a hosted copy and the standalone file creates separate records.

## Series and rooms

Tournament uses three 15-round races. Marathon uses three races with custom rules. Choose Next heat on the results screen. Wins decide the series, followed by total electoral votes.

For a shared board, use the served version. Choose Play online, host a room, and share the invitation code with trusted players. Guests see the same screen including secret choices. The host chooses who controls the board. Use Second screen on both windows to share within one browser profile. Online mode uses PeerJS signaling and WebRTC, which some networks block. Rankings remain on the host device.

## Forecasts

Election Central samples 300 allocations of outstanding votes or 1,000 with a pollster. It holds won states fixed and weights remaining votes by cash, approval and endorsements. These are estimates of the current position. Future purchases, trades and the election deadline can change the outcome.

## Card photos

Click any board card or map state for its details and a photo of the state house or city hall, even while a purchase is waiting. Photos come from Wikimedia Commons, cropped; credits and licenses are in `js/data/photos.js` and under each picture. Springfield shows its Old State Capitol because Commons has no photo of its city hall.

## Checks

Run with Node 24 or a compatible runtime.

```sh
node tests/campaign.mjs
node tests/edition.mjs
node tests/advanced.mjs
node tests/opening.mjs
node tests/auction.mjs
node tests/casual.mjs
node tests/hint.mjs
node tests/photos.mjs
```

## How to Win
Secure **270 Electoral Votes** out of 538 across all 50 U.S. states and Washington D.C. Even if you finish with \$1 left, hitting 270 wins the Presidency immediately.

If nobody gets there, **Election Day** ends the race after a set number of rounds (60 in Standard, 45 in Blitz, adjustable at setup) and the most Electoral Votes wins.

## Features
- **Forked, road-trip-style 80-tile board** with a landmark for every stop (pick Midwest or Sun Belt, then Northeast or West, for a 49 to 58 space lap) with **63 endorsements** (governorships & mayoralties) across **25 color-coded Property Sets**
- **Interactive U.S. Electoral College Map** inside the board center — updates live as states are captured
- **Election Night finale**: states are called one by one, down to a "too close to call" decider
- **Home states**: draw a free home state, start there, and buy only in your home region on the first lap
- **Auctions** whenever anyone, bots included, passes on an open endorsement. Playing solo, you set one top bid and pay only enough to win; people sharing a device take turns raising
- **Debates** every 10 rounds: secret cash bids, with approval on the line
- **Region bonus**: lead a region on Electoral Votes for extra lap income
- **Contests**: spend cash and approval on a dice-off to take a rival's endorsement
- **Swing states**: once every endorsement in a state is claimed, whoever holds the most wins it, with the governor breaking ties
- **8 Career Paths**: Senator, House Representative, Tech Mogul, Public Organizer, Populist, Military Leader, Governor, and Civil Rights Leader
- **Running mates**: a round 16 convention where whoever is behind picks first from 8 mates, each with a perk, a drawback and a home state
- **Breaking news**: headlines change the rules in part of the map for 5 rounds, with a one-round warning
- **Networking Levels (0–3)** paying \$65M / \$100M / \$135M / \$170M per FEC Quarter lap
- **Public Approval system** that changes endorsement prices, contest rolls, and odds on **Leaks** and **October Surprises**
- **20 Special Ability cards**, including **Protest**, **Military Bases (+10% rent)**, and **Presidential Pardons**
- **Backroom Trading** with Trade Permits (max 5 properties, max \$1B cash, 1 trade per turn)
- **Donor Ball pot** collecting fines/penalties and replenishing to \$200M after each claim
- **Secret goals**: pick a hidden side mission, finish it for cash and approval, then pick another
- **Rival personalities**: six bot styles with their own strategy, one-liners and grudges
- **AI Opponents** that also trade with each other and **Local Pass-and-Play (2–4 players)**

## Running Locally
Because this uses ES modules, serve the folder with any local HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

## Tabletop 5.1

Daily Challenge uses the guided campaign with a seed based on the UTC date. Each candidate can buy one opening offer. Tabletop deals offer distinct states with a mid-sized state and a multi-office state when available. Route previews use conditions before movement.

Holding three states in a region grants +1 on contest rolls there. Campaign HQ offers attack ads against one rival for $75M, adding +2 to your contest roll against them that turn. Advanced tabletop campaigns unlock training at three and six held states. Spend an HQ action on a permanent 5% endorsement discount or $40M more per payday. Choose the same track twice to double the benefit.

Run the release checks with `node tests/release.mjs`.
