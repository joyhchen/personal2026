# Main flows

## Free Market loads with Sweet Ribbon bubble and links
- Start: index.html
- Expect: "FREE MARKET — CH. 1" badge; pink Joy Chen chat bubble with "@@@@@" ASCII banner and "JOY CHEN"; GitHub, LinkedIn, X link buttons; Joy character sprite; 4 slimes (green, blue, orange, pink); merchant stalls with signboards; Dungeon Portal on the right; 2D pixel-art generated art everywhere (character, slimes, stalls, portal, background).

## Move Joy and jump
- Steps: press ArrowRight/ArrowLeft (or A/D), press Space
- Expect: Joy walks both directions, camera follows on narrow screens, jump arc with particles; bubble follows Joy.

## Interact with market props
- Steps: click a slime; click a merchant stall; click the ground
- Expect: clicked slime bounces with heart; stall shows merchant toast; click ripple on ground and Joy walks to clicked point.

## Enter Dungeon through the portal
- Steps: walk to the glowing portal on the right, press ArrowUp (or click the portal)
- Expect: screen flashes, scene becomes "HENESYS DUNGEON — BOSS LAIR", bubble hides, boss HP bar appears, boss monster sprite visible, return portal on the left.

## Fight the boss
- Steps: press Z / X / C near boss, or click the boss; press 1 / 2 for potions
- Expect: damage numbers, boss HP bar decreases, MP drops for skills, potions restore HP/MP; defeating boss shows "BOSS DEFEATED!" banner, Jesos coins drop and are collected.

## Respawn / next boss / return
- Steps: press R after victory or defeat; click "Back to Free Market"
- Expect: next stronger boss spawns, or respawn returns to Free Market with full HP.

## HUD controls
- Steps: click skill buttons (Slash/Beam/Nova), potions, Sound toggle, "Enter Dungeon →" quick button
- Expect: same effects as keyboard; mute button toggles "SOUND: OFF/ON".

# Requested change for this edit
- Replace canvas-drawn vector art with actual generated pixel-art RPG graphics: Joy character sprite, 4 colored slimes, horned mushroom boss, Free Market background, Dungeon background, merchant stall, portal, wooden and stone platform sprites.
- All previous flows above must still work after the swap.

# Requested changes for this edit
- Replace the AI-generated girl character, shop vendors, and portal with openly licensed sprite rips found online (no copyrighted commercial sprites are used; see CREDITS.md).
- Make the jump motion classic 2D side-scroller style: floaty rise, hang at the apex, snappy fall, Down+Space drop-through platforms, landing squash with dust.
- Restyle all graphics outside the scene (HUD: boss bar, HP/MP/EXP, level badge, Jesos, skill buttons, map badges) to classic navy-and-gold pixel UI with Pixelify Sans.
- All flows above must still work after the swap.
