# Campaign: The Game — The Race to 270

A political strategy board game designed by **Zachary Cortez**, built as an interactive browser game playable solo against AI candidates or in local pass-and-play (2–4 players).

**Live Play (GitHub Pages):** https://zachzc3.github.io/campaign-the-game/

## How to Win
Secure **270 Electoral Votes** out of 538 across all 50 U.S. states and Washington D.C. Even if you finish with \$1 left, hitting 270 wins the Presidency immediately. Blitz games race to 180.

If nobody gets there, **Election Day** ends the race after a set number of rounds (60 in Standard, 45 in Blitz, adjustable at setup) and the most Electoral Votes wins.

## Features
- **Forked, road-trip-style 80-tile board** with a landmark for every stop (pick Midwest or Sun Belt, then Northeast or West, for a 49 to 58 space lap) with **63 endorsements** (governorships & mayoralties) across **25 color-coded Property Sets**
- **Interactive U.S. Electoral College Map** inside the board center — updates live as states are captured
- **Election Night finale**: states are called one by one, down to a "too close to call" decider
- **Home states**: draw a free home state, start there, and buy only in your home region on the first lap
- **Auctions** whenever anyone, bots included, passes on an open endorsement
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
