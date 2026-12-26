# The Nativity Adventure

A 3D storybook game about the first Christmas, told by the people who were there. Hand-carved figures, lantern light, and five playable chapters that take about 25 minutes in all.

**Play it:** https://christmas-nativity-game.vercel.app

## Chapters

| Chapter | You play | What you do |
| --- | --- | --- |
| The Road to Bethlehem | Joseph | Lead the donkey from dusk into night and keep the lantern fed |
| No Room at the Inn | Joseph, then the innkeeper | Knock on doors, then turn a stable into a place to stay |
| Good News in the Fields | A young shepherd | Call the flock home with a flute, find the lost lamb, sing with the angels |
| Follow the Star | The wise men | Trace constellations, then race camels over the dunes |
| Silent Night | Everyone | Light ten candles and make a Christmas card |

Each of the first four chapters hides three scrolls and ends with three questions. Scripture is quoted from the King James Version. The scrolls point out where tradition has added to the Bible's account.

## Controls

| | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | WASD or arrow keys | Drag on the left | Left stick |
| Act | Space, Enter or E | Round button | A |
| Look around | Drag with the mouse | Drag on the right | |
| Pause | Esc | Pause button | Start |
| Full screen | F, or the corner button | Corner button | |

## Run it

```bash
npm install
npm run dev           # http://localhost:3000
npm run build         # production build in dist/
npm run build:single  # one self-contained HTML file in dist-single/
```

## How it is made

TypeScript, Three.js and Vite. There are no model, texture or audio files.

- `src/core/sculpt.ts` blends simple shapes as distance fields and turns them into smooth meshes with baked colour and soft shading. Every person and animal comes from here.
- `src/core/audio.ts` synthesises the carols (all public domain) and sound effects.
- `src/core/engine.ts` handles rendering, post effects and a resolution that adapts to the device.
- `src/levels/level.ts` is the shared framework. Chapters are written as `async` scripts: `await this.talk(...)`, `await this.go(...)`.
- `src/content/story.ts` holds the scrolls, questions and chapter text.
- `dev/` has a model gallery and the script that shoots the chapter cards.

## The original

Version 1 is kept on the `v1` branch and the `v1.0.0` tag. A playable build is in `public/v1` and linked from the title screen.

## License

MIT
