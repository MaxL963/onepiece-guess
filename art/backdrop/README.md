# The two background scenes

`scene-op.js`, `scene-mcu.js`, `nika.webp` and `doom.webp` are made by the scripts in this folder. All of it is original work except Nika's outline, `art/nika.svg`, which is traced from a photo of a cut-out figure. `backdrop.js` brings it to life in the browser.

Commands run from this folder; `$S` is its full path. Results go to `art/out` and `blender/out`, which are not kept in git.

## One Piece: Sun God Nika before the sun, painted in the browser

`art/paint.js` holds the brushes, `nika.svg` his silhouette, `clouds.js` the clouds. The sun is drawn live by `backdrop.js`. From inside `art` (needs Microsoft Edge):

    mkdir out
    node bench.mjs figure.html
    node bench.mjs sky.html
    node bench.mjs strips.html "s=far"     # also s=mid and s=near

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

## Into the game

    cd art && node bench.mjs enc.html "l=m-winL:.8,m-winR:.8,m-rune:.8,m-lamp:.8,m-him:.82,m-aux:.85" 60
    node pack.mjs ../..     # writes scene-op.js and scene-mcu.js
    node ../../wiki.mjs     # from the project folder: new version stamps

`nika.webp` (1440 by 760) and `doom.webp` (1440 by 1090, the whole hall) are pictures of the finished scenes with animations off.
