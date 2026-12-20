# Life-stage content engine

The content engine is the app's library of research-backed questions, illustrated stories and "what to do" guides for every age from 18 to 40 and every relationship stage. Coach, Today and the stage check-in read from it.

## Stages

Members pick one of four stages, and the app asks again every 30 days:

- **Exploring**: single, crushes, apps, situationships, heartbreak, figuring out what they want.
- **Dating**: seeing someone or in a relationship, not settling down yet.
- **Settling**: looking for a life partner, family introductions, engaged, deciding to move in or marry.
- **Committed**: long-term relationship, living together or married, including with children.

Until a member picks, the stage is guessed from the profile's relationship status. Age comes from the date of birth, and the check-in can override it (useful for trying the app at another age).

## Age bands and look

Each band has its own accents, sky, story colours and greeting line (`apps/mobile/src/lib/look.ts`): Spark 18–21, Bloom 22–25, Horizon 26–29, Hearth 30–34, Grove 35–40.

## Data

- Contract: `packages/shared/src/engine/schema.ts` (zod). Selection: `select.ts`. Loader: `index.ts`, imported as `@surrender/shared/engine`.
- Data: `packages/shared/src/engine/data/*.json`, one file per age band and stage group (`a18-early` is 18–21 exploring and dating, `a18-late` is 18–21 settling and committed, and so on), `years.json` (a profile for each age) and `sources-core.json`.
- Every item cites sources by id. New sources live in the file that first used them.
- Check: `pnpm --filter @surrender/shared check:engine` validates every file and prints coverage by age and stage. The shared test suite also fails if any age and stage drops below 8 questions, 2 stories and 3 guides.

## Rules the content follows

From the founding documents: no 0–100 scores or partner ratings, no gendered roles, never generalising about men or women, never pushing marriage or asking whether or when someone plans to marry, never shaming. Safety situations (violence, control, dowry demands, sextortion, threats over caste or religion) are never treated as communication problems: their guides give safety steps and helplines (112, 181, 1930, Tele MANAS 14416).

## Adding content

Add items to the right band file (or a new file, then import it in `index.ts`), prefix ids with the file's prefix, cite real sources only, and run the check.
