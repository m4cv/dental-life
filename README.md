# Dental Life

A mobile-first 3D life simulation of a fourth-year dental student living in Yemen.
Runs in the phone's browser from a web link — no install, no second device.

**Current status: complete (v1.4.0). All fourteen stages are built.**

**v1.4.0.** **Plays without the internet.** The first complete visit keeps the whole game on the phone (about 7 MB); from then on the link opens at once, also where the site cannot be reached. The gift and the menu say how far it is and when it is done; a newer version is fetched quietly and offered with a line to tap.

**v1.3.1.** Made for a weak connection: the models are 40 % smaller on the way, start to load while the gift is being read, go on where a broken download stopped, and stay on the phone for the next visit. If something still fails, the screen says so and has a *Try again* button.

**v1.3.0.** The day starts with a **short scene**: the alarm at 06:30 in the dark, she wakes up, sits up, stretches, stands, and the words *Help Shahd through her day* come (a tap skips it); at night she really lies down to sleep. The list of tasks is gone: the card on the left shows **one thing at a time**, in the order of a real day (teeth, breakfast, coat, mirror, notebook, car, classes, lunch, a friend, home, study, dinner, bed), and only that one is guided. **Every task has its place shown**: a pin over it (also through walls), a ring on the floor where to stand, dots on the floor along the way round the furniture, and the arrow with the metres.

**v1.2.0.** The link opens with a wrapped gift: a tap lifts the lid and shows the letter, then the menu. The 🎁 button of the menu opens it again (`?gift` shows it in any case; the browser tests skip it). With the private link a picture comes out of the box instead of the drawn student; it is stored encrypted (`src/ui/gift/sealed.ts`) and the key is in no file of this repository.

**v1.1.0.** A new face for the student (own proportions, brows, eyes, a smile that shows her teeth from time to time), a **long pink abaya** under the lab coat instead of trousers, badges on the coat. The bedroom's dressing table and perfume cabinet changed places with the wardrobe. The guide is now a **small arrow with the metres left** under the clock; its words show for a few seconds when there is something new (tap it to read them again), and on the road the checklist only keeps what is still to do. **Ninety Street and Inma were rebuilt** after the user's satellite pictures: buildings that stand back behind car parks and sandy strips with parked cars and minibuses, a public garden with a fountain, black-and-white kerbs, gantries with direction boards, Arabic shop signs, balconies, air conditioners, solar panels and tanks, the named buildings of the map (hospital, hotels, mall, library …), the flower-shaped roundabout, the blocks of flats of Inma with a mosque, and the volcanic mountains on the horizon. The order and the outlines follow the map; the fronts are drawn freely, because no street-level photograph was available.
The game is played **with the phone held sideways (landscape)**. Tap **New Game** and you wake up in the bedroom of a single-storey home built from the photographs: the living room (dark glossy tiles with white lace pattern, grey velvet sofa, black marble television wall), the dining area (white marble table, blue-grey chairs), the bedroom (white beams, champagne curtains, sage-green bed), the dressing table with its round lit mirror, and a plain bathroom. A **morning routine** has five steps, one after the other — brush your teeth, have breakfast, put on your coat, check the mirror, pack your notebook — each done with the **Interact** button that appears when you stand at the right place. The front door stays shut until all five are done.

Since Stage 5 the door opens onto a **walled yard with a gate**, then a **narrow lane** between two- to four-storey flat-roofed buildings, side lanes, and **Ninety Street (شارع التسعين)**: a wide divided road with pavements, a median with palms and street lamps, a pedestrian crossing and shops on both sides. It is all one world — no loading screen between the bedroom and the street — and a chip at the top names where you are (At home, Home yard, Neighbourhood lane, Ninety Street). A road-works barrier closes the south end of Ninety Street; the north end is open since Stage 7.

Since Stage 6 a **small light-blue hatchback is parked in the home lane**. Walk up to it and tap **Get in car**: the character disappears into the driver's seat, the camera swings behind the car, the stick steers and two pedals appear under your right thumb — **Gas** and **Brake** (the brake also reverses once you have stopped). A speedometer (km/h, gear D or R) shows at the bottom. Drive along the lane, across Ninety Street, and stop the car to **Get out** again. The car is solid: it stops at walls, lamps, palms and the barriers, it cannot enter the house, and she cannot walk through it either.

Since Stage 7 **Ninety Street goes on north for 330 m** between rows of shops (with a few side streets), ends at a **roundabout**, and the third exit leads west along **Al-Shaab Street (شارع الشعب)** to the **gate of the university**: a walled compound with a guard booth, a sign in English and Arabic, a forecourt with a tan canopy and parked-car bays, and the cream stone main building (four floors, arched windows, a projecting entrance with steps and a red carpet). Once the front door is open a card at the top says **University · N m**, shows an arrow that points along the road whichever way the camera looks, and tells you what comes next ("Roundabout ahead: take the 3rd exit…"). The **clock now runs with the distance** you travel (a game minute for every 42 m, on foot or by car; about 19 minutes for the whole drive, so you arrive at about 07:19) and a message tells you the time when you reach the forecourt.

Since Stage 8 **the main entrance of the university is open**. From the forecourt you walk up three steps on the red carpet (you really climb 45 cm, the camera rises with you), through the 5 m doorway between the blue shoulders and into the **lobby** (granite floor, a guard at his desk, two benches, potted plants). An arch leads to the **ground-floor corridor**, which has doors to **Lecture Hall 1** (now the Grand Hall; desks in rows, a lectern, a lecturer at the board and four students), **Lecture Hall 2** (now Hall 313), the **Student Affairs office**, and at the back a door out to the **courtyard**: two lawns inside low hedges, blue benches along both wings, two canopied kiosks with tables and stools, and a date palm in a round planter. Eighteen people stand or sit about the place; they are still, they do not talk and there is nothing to interact with yet. Indoors the ceiling stays over you, the camera stays under it, and a light travels with you; the chip names the room (University lobby, Ground-floor corridor, Lecture Hall 1 or 2, Student Affairs office, University courtyard). The upper three floors, the stairs and the ground floors of the two wings are **not** open: they are closed blocks until a later stage needs them.

Since Stage 9 **the university has a timetable**. On the menu you choose the **day of the week to start on** (Saturday to Thursday); the clock shows it (for example *Mon 07:19*) and the **🗓 Timetable** button next to Menu opens the real weekly timetable of the fourth level, **Group B**: the subject, the doctor, the time, the place and a status for each session, with a tab for every day. Once you are inside the university a card says which lecture is next and **guides you to its hall** (an arrow, the distance and what to do). The two lecture halls are now named like the timetable, **Grand Hall** and **Hall 313**. Walk to the **end chair of the first row** (by the aisle) and the Interact button offers *Attend: Periodontology 1* (or whichever lecture is next in that hall): she sits down, the clock runs on to the end of the lecture (you wait if you are early) and the attendance is written down: **present** if you sit down up to 10 minutes after the start, **late** up to 30, and after that the door is shut. A lecture is attended by sitting through it; there are no questions yet. **Lab sessions are listed as on the paper timetable but cannot be played yet**; the clinic sessions became playable in Stage 10. The day does not advance in this stage (next day and sleep come in Stage 12). `?day=sat|sun|mon|tue|wed|thu` picks the day without the menu.

Since Stage 10 **the dental clinic is open**: a large hall on the ground floor of the west wing, through the **double door at the west end of the ground-floor corridor** (a green *Dental Clinic* sign marks it). Inside are **twelve dental units** (patient chair, instrument tray, stool) in three columns, a hand-wash counter with two basins, a sterilising counter with two autoclaves, a storage counter, the doctor and a few students. The **clinic sessions of the timetable are now playable** (Sunday, Tuesday and Thursday for Group B): the card guides you from wherever you are to the clinic door and then through **three steps of getting ready, in order: wash your hands at the sink, put on a mask, put on gloves** (each is an Interact button at its own place along the counter and moves the clock on a minute or two; a checklist of three chips on the card ticks them off). Only then does the **stool at your dental unit** (the first row, by the east aisle) offer *Attend: …*: she sits on it, the clock runs to the end of the session and attendance is written down with the same rules as a lecture (present up to 10 minutes after the start, late up to 30). When the session is over the mask and gloves come off, so the next session starts again from the sink. The timetable counts clinic sessions together with lectures (for example *Today (Tuesday): 1 sessions*). `?prep=done` skips the getting ready.

**What is real and what is estimated.** *(Stage 8: there are no photographs of the inside of the university or of its courtyard layout, so every room, its size, the furniture, the people and the courtyard are **estimates** built from the three photographs of the front and the courtyard; the real rooms, the real timetable and the real lecture halls will replace them when you send photographs.)* The furniture, colours and materials of the home follow the photographs. The room sizes, the door positions and the whole bathroom are **estimates** (no floor plan and no bathroom photo yet); the kitchen is not built. The outdoors is built from satellite screenshots of Ninety Street only: the *character* (packed flat-roofed blocks in sand, cream, pink and grey, narrow lanes, a wide divided road) is taken from them, but the position of the home on the map, the lane widths, the individual buildings and the yard are **estimates**, generated by a fixed seed. Nothing here is a 3D scan of the photographs and no real building is reproduced. **The route is a compressed, stylised version of the real drive** (about 800 m instead of several kilometres): the university's address (Al-Shaab Street, east of Inma City, Aden) and the look of its front come from the photographs, but where the home is relative to it, the roundabout, the side streets and every other building along the way are **estimates** until you send the home's location and street-level photographs. The Stage 4 home alone is kept at `?scene=home`, the Stage 3 courtyard test set at `?scene=courtyard`, the Stage 2 character inspector at `?preview=1`. `?at=x,z,deg` starts anywhere in the neighbourhood (0° faces south, 90° east, 180° north, 270° west; the front door is at x 2.5, z 0.1) and `?routine=done` skips the morning routine, so the front door is already open. `?car=x,z,deg` parks the car somewhere else and `?drive=1` starts her in the driver's seat (for testing). **The dental clinic of Stage 10 is an estimate too**: its size, the position of the door, the twelve units, the counters and the order of the three getting-ready steps are built without photographs or a plan of the real clinic, and the way she washes, masks and gloves is simplified. See `docs/ARCHITECTURE.md` for the plan.

**Since v0.10.2 every action is really done with things.** She takes the toothbrush out of its cup, brushes and rinses it under the running tap; fixes her scarf in a mirror that shows her; slides the wardrobe open, takes the lab coat off the rail and puts it on (she starts the day in her pink abaya, without coat or bag); sits down to breakfast, eats the bread in three bites and drinks her tea; puts the notebook into the bag and the bag on her shoulder; and turns the knob of the front door. In a lecture or a clinic session she writes in her notebook. In the clinic she lathers and rinses her hands, takes a mask out of the box and puts it on, and pulls on two gloves. The camera comes round so you can see her hands. `?act=eat,0.3` holds one action at one moment (for testing).

Since Stage 11 **patients come to the clinic sessions**. When she sits down at her unit a patient is lying in the chair: ask about the complaint, examine (mirror, cold test, percussion, probing, a radiograph drawn for the case), decide on a diagnosis, then treat. Every step of the treatment starts with a choice from the instrument tray (and sometimes a clinical question) and is then **done by hand on a 3D close-up of the mouth**: drag the instrument over the marked places, or hold and let go at the right amount or time (1.5 to 2.0 ml of anaesthetic, 20 seconds of light, half a millimetre short of the apex). Slips outside the working area count. The doctor marks history, examination, diagnosis, decisions, instruments and handling out of 100. There are **ten invented patients** in the five clinical subjects of the timetable: root canal treatment, an abscess with a sinus tract, a two-surface filling, a broken front tooth, a crown, a partial denture, an extraction, an extraction on warfarin, gingivitis and periodontitis. *Only watch today* lets the session run by itself. The content follows common undergraduate teaching with shortened times; it is a game, not a clinical guideline. `?case=<id>` brings a chosen patient and `?cases=off` switches them off (for testing).

Since Stage 12 **the days go on**. She has three needs (food, energy, mood) that follow the clock. After the classes a card shows **the way home** (out of the building and back along the other lanes); at home she can have **dinner**, **study** at the dining table (questions on tomorrow's subjects), rest on the sofa and, from 18:00, **sleep**: the next morning starts at 06:30 with the routine. The week runs from Saturday to **Friday, a day without classes** (no coat, no notebook). On **Ninety Street** the grocery, the café and the bookshop are open, and there is a kiosk in the university courtyard; she has a weekly allowance of 40,000 rials. After every lecture the lecturer asks **three questions**, and Thursday ends with a **weekly exam** of ten (a bank of 72 questions in the nine subjects). The **phone** holds the tasks of the day, messages and the **grade book** (attendance, quizzes, clinic marks). Five people can be talked to. **Evening and night** fall: sunset about 18:00, street lamps, lit shop windows, stars. `?quiz=off` leaves out the questions (for testing).

Since Stage 13 **the game saves itself**: every few seconds, when the phone turns to something else, and when you go back to the menu (never in the middle of a lecture, a patient or a quiz). The menu then offers **Continue** with the week, the day and the time. The save stays on the phone, in this browser; clearing the browser's data deletes it. The phone has a **map** of the whole town, drawn from the same data as the streets: drag it, zoom, and **tap a place** (home, university, the three shops, your car) to be guided there by an arrow and a line. Addresses with test parameters do not save (unless `?save=1`).

Stage 14 is the finish. **Other cars** drive on Ninety Street and Al-Shaab Street: they keep their lanes, give way on the roundabout, stop for her and go round a car left on the road; **people walk** on the pavements, in the corridor and in the courtyard. **Sound** is made in code (no files): steps, the car, water, the instruments of the clinic, birds by day and crickets at night. At night the cars have headlights. After four weeks the **results of the semester** come, and the game goes on. The menu and the phone have **settings** (sound, speed of looking, graphics, a technical read-out) and **how to play**. On a phone that cannot keep up the game lowers its resolution, then leaves out the traffic and the mirrors by itself. The page can be added to the home screen and then opens full screen. `?traffic=off` empties the streets (for testing).

### Controls
| Input | Touch | Keyboard / mouse |
| --- | --- | --- |
| Move | Left half of the screen: touch and drag (the joystick appears under your thumb) | WASD or arrow keys |
| Look | Right half of the screen: drag | Drag with the mouse |
| Zoom | Pinch with two fingers on the right half | Mouse wheel |
| Run | **Run** button (toggle) | Hold Shift |
| Re-centre camera behind her | Round arrow button | C |
| Interact (brush teeth, mirror, door, get in / out of the car…) | **Interact** button, left of Run, shown only when something can be done where you stand | E |
| Steer (in the car) | Left thumb on the stick, sideways | A / D or left / right arrows |
| Gas / Brake (in the car) | **Gas** and **Brake** pedals under the right thumb (Brake also reverses) | W or up arrow / S or down arrow |

## Run it

Requires Node 20.19+ (Node 22 recommended).

```bash
npm install
npm run dev        # http://localhost:5173 — also prints a "Network" URL for your phone
npm run build      # type-checks, then builds to dist/
npm run preview    # serves dist/ at http://localhost:4173 (also on the LAN)
```

### Test on a phone
1. Put the phone and computer on the same Wi-Fi.
2. Run `npm run dev` and open the **Network** URL it prints (e.g. `http://192.168.1.20:5173`) in the phone's browser.

### Get a real web link
`npm run build`, then upload the `dist/` folder to any static host (Netlify Drop, Vercel,
Cloudflare Pages, GitHub Pages). The build uses a relative base path, so it works from any URL
or sub-folder.

### Automatic GitHub Pages build
`.github/workflows/deploy-pages.yml` runs `npm install` and `npm run build` on every push to
`main`, then publishes `dist/` to GitHub Pages. One-time setup in the repository:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

## What Stage 1 contains
- Vite + React 19 + TypeScript (strict) + Tailwind CSS 4 + Zustand.
- three.js through React Three Fiber (drei is installed for later stages).
- Mobile shell: no scrolling or pinch-zoom, safe-area padding for notches, 44px+ touch targets.
- Main menu → **New Game** → a 3D test scene (lights, shadows, fog, slow orbiting camera) with an
  FPS / pixel-ratio / viewport read-out for checking performance on a real phone.
- WebGL 2 check with a clear message on unsupported browsers, an error screen if the 3D canvas
  crashes, and a "graphics interrupted" notice if the phone drops the GL context.
- The 3D code is lazy-loaded: the menu appears fast, three.js downloads when you press New Game.

Not in Stage 1 (by design): character, camera controls, joystick, real locations, save system,
React Router, Rapier physics. They arrive in the stage that needs them.

## Folders

| Path | Purpose |
| --- | --- |
| `src/` | Game source (see `docs/ARCHITECTURE.md`) |
| `public/assets/<category>/` | Generated / modelled game assets loaded at runtime |
| `reference/photos/<category>/` | **Original photographs — never modified.** Kept local, not in the public repository |
| `reference/INDEX.md` | What each photo shows, and what is still missing (local only) |
| `docs/` | Architecture and planning notes |

## Models and credits

The student and the people of the campus are built by the scripts in `tools/people/` from the human body of the
[MakeHuman](https://github.com/makehumancommunity/makehuman) project, whose assets are released under CC0 (public domain); the
clothes, the skin painting and the shaping are this project's own. See `docs/ARCHITECTURE.md`, "Graphics (v0.10.1)".
