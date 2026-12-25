# The two background scenes

`scene-op.js`, `scene-joyboy.js`, `scene-mcu.js`, `scene-emperor.js`, `scene-coronation.js`, `nika.webp` and `doom.webp` are made by the scripts in this folder. All of it is original work except Nika's outline, `art/nika.svg`, which is traced from a photo of a cut-out figure, and Gear 5, who is cut out of two pictures (see below). `backdrop.js` brings it to life in the browser.

Commands run from this folder; `$S` is its full path. Results go to `art/out` and `blender/out`, which are not kept in git.

## One Piece: Sun God Nika before the sun, painted in the browser

`art/paint.js` holds the brushes, `nika.svg` his silhouette, `clouds.js` the clouds. The sun is drawn live by `backdrop.js`. From inside `art` (needs Microsoft Edge):

    mkdir out
    node bench.mjs figure.html
    node bench.mjs sky.html
    node bench.mjs strips.html "s=far"     # also s=mid and s=near

### Gear 5, for whoever types "joyboy" on the home page

He is not painted here: he is cut out of two pictures of the same One Piece drawing (`joy-him.webp` with a margin of 60 of 1464 by 1456 points, `joy-shape.webp` his outline for the shadows), his lines redrawn finer by Real-ESRGAN (`realesr-animevideov3`). The pictures belong to their makers and are not kept in this folder.

Everything else is live: `backdrop.js` bends him like rubber (`RUBBER`), turns the sun into a moon (`wake`) and follows one list of beats (`BEATS`, `HOPS`, `HAS`, `SCORE`), which `../../sound.js` plays. Every drum and bounce is computed in the browser; the drum follows a table measured in the song (`STROKE`), and so do its beats: a heart, then a gallop. His laugh and the music are two YouTube videos, played by YouTube's own player in the corner (`music` in `sound.js`); without it the laugh is computed too. Each starts early and unheard, and is moved until it is in time (`music.cue`): the five letters fall on the five laughs at 8.01 to 8.87 s of the first video (`HAS`), the snap on 0:53 of the second. A click on him makes him bounce (`poke`, `bounce`).

## MCU: Doctor Doom in his hall, modelled in Blender

1. Unzip [Blender 4.5.9](https://download.blender.org/release/Blender4.5/) into `blender/blender-4.5.9-windows-x64`.
2. Unzip the [Human Base Meshes](https://download.blender.org/demo/asset-bundles/human-base-meshes/) 1.4.1 bundle (public domain, CC0) into `bodies`. It gives the body under the armour and the face behind the mask.
3. Paint the windows and the green fire on the floor: `node bench.mjs glass.html` and `node bench.mjs sparks.html` from inside `art`.
4. From inside `blender`:

        mkdir out
        bash run.sh rig.py "$S"
        bash run.sh armour.py "$S"
        bash run.sh cloth.py tunic 60 "$S"     # then cloak and mantle the same way
        bash run.sh dress.py "$S"
        bash run.sh hall.py 1920 96 final "$S"   # about a minute; 960 24 draft for a quick look
        bash run.sh mix.py final .9 .9 .9 .6 "$S"   # the whole hall as one picture, art/out/final.png
        bash run.sh encode.py final "$S"

   The room follows one reference picture, 736 by 1307 points: `at(x, y, z)` in `cam.py` gives the place in the hall that is seen at that point of it. `air.py` adds haze, glow, shadow in the creases and the fire afterwards, and lays the sun over the stone (rendered by itself, through the painted glass, so that leads, throne and Doom throw shadows); `floor.json` holds the gold lines, for the hall and the fire alike. The hall is rendered in two layers (hall, throne), each lit by four separate lights: left window, right window, green fire, gold. It prints where his eyes are (`AT eyeL`, `AT eyeR`): when his pose changes, put those in `EYES` and `HEAD_AT` in `backdrop.js`.

## MCU: Emperor Doom, for whoever types "emperor" on the home page

The same body and the same room, so that both pictures lie exactly over each other when one becomes the other. `emperor.py` dresses him (white armour, the cape with fur), `palace.py` turns the hall into marble and gold; `hall.py`, `mix.py` and `encode.py` use them when the name begins with `emperor`. After the steps above:

        node bench.mjs emperor.html                   # inside art: his cape, the gold relief
        bash run.sh emperor.py "$S"                   # inside blender
        bash run.sh hall.py 1920 56 emperor "$S"
        bash run.sh encode.py emperor "$S"

### The coronation: six seconds in which one hall becomes the other

`film.py` puts both halls into one scene. Every part has its own clock (`clock()`): white liquid erupts under the throne, runs over the floor and climbs the walls (`BANG`, `RUN`, `CLIMB`), pushes the green on before it and sets as marble. What splashes through the air is a real flow, computed by `liquid.py`; the wet coat on floor and walls is painted by `paint()`. It climbs Doom himself too: `shell.py` lays one smooth skin around him and the emperor and breaks it into 105 pieces, `shellplay.py` lets it rise as liquid, set as marble, crack in jumps (`TICKS`) and burst (`BURST_`), with the emperor inside. Beams and crown rise (`RISE`), the cape opens along the way it will lie (`cape()`), stones leap as the wave passes (`LEAP`). From inside `blender`:

        bash run.sh hall.py -save 1920 8 final "$S"        # only saves the scene; the same for emperor
        bash run.sh liquid.py 128 112 "$S"                # the splash, 112 frames; then rename out/liquid128 to out/liquid
        bash run.sh shell.py "$S"                         # the marble around him
        bash run.sh film.py film 520 8 24 0 150 30 "$S"    # a quick look: width, samples, frames a second, first, last, step
        bash run.sh film.py maps 1480 4 24 0 0 1 "$S"      # when each spot changes, for the sparks that backdrop.js draws and for film_post.py
        bash run.sh film.py film 1480 11 48 0 300 0 "$S"   # all 301 frames, about 50 minutes; goes on where it was stopped
        bash run.sh film_post.py 1480 0 300 1 "$S"         # makes both ends equal to the page's own pictures
        RATE=6500 bash run.sh film_code.py 1480 0 300 good "$S"   # art/out/film.webm, 48 pictures a second; the page blends between them

The beats of the film (`SWAP`, `CRACKS`, `CROWNED`, `HITS` in `backdrop.js`) follow the times in `film.py`.

## Into the game

    cd art && node bench.mjs enc.html "l=m-winL:.8,m-winR:.8,m-rune:.8,m-lamp:.8,m-him:.82,m-aux:.85" 60     # the emperor's the same way, with e- for m-, and "l=when:.9"
    node pack.mjs ../..     # writes the scene-*.js
    node ../../wiki.mjs     # from the project folder: new version stamps

`nika.webp` (1440 by 760) and `doom.webp` (1440 by 1090, the whole hall) are pictures of the finished scenes with animations off.
