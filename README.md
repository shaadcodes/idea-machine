# Idea Machine

Give it a song or film topic. It writes five YouTube titles, a description and hashtags, and shows how the video will look on YouTube before you publish.

Built for a film and music studio that uploads often and would rather spend the time on the work.

## What it does

- **Writes the whole upload.** Titles with different angles, a description, hashtags and thumbnail text, in English, Hindi, Hinglish, Punjabi or Spanish.
- **Previews the result.** See the title and cover in a home feed or suggested list. It measures the text and warns you if the title gets cut off. You can try your own cover image, which never leaves your browser.
- **Lets you keep the good parts.** Edit anything, or rewrite just the titles, description or hashtags. Undo brings the old version back.
- **Doesn't make up credits.** Missing facts become blanks such as `[Director]`, and the app lists the ones still to fill in.
- **Copies in one click.** Copy one part, or everything in upload order.
- **Remembers.** Your last 12 results are saved in your browser.

No API key? Choose **See an example** to explore a saved result.

## Run it

You need Node.js 20.9 or newer and a [Gemini API key](https://aistudio.google.com/apikey).

```bash
npm install
cp .env.example .env.local   # then add your key as GEMINI_API_KEY
npm run dev
```

Open http://localhost:3000.

`npm run check` runs the type check, linter, tests and production build.

## Deploy it

Import the repo in Vercel, add `GEMINI_API_KEY` under Environment Variables, and deploy. For a strict rate limit on a public link, also add the two Upstash Redis variables listed in `.env.example`.

## How it works

```
Brief form ──▶ POST /api/generate ──▶ Gemini
                 checks the input        │
                 limits requests         │ JSON, a few words at a time
                 hides the API key       ▼
Results  ◀── validated result ◀── streamed preview
```

| Tool | Job |
|---|---|
| Next.js, React, TypeScript | The page and the serverless API route |
| Gemini | Writes the copy as structured JSON, with a smaller model as backup |
| Zod | One schema for the form, the API, the model output and saved data |
| Zustand | App state, undo and saved history |
| GSAP | The film-leader countdown and the reveal of results |
| Tailwind CSS | Styling |
| Upstash Redis (optional) | Rate limiting shared by all serverless instances |
| Vitest | Tests for the API route, streaming and YouTube rules |

## Design choices

- **The loading screen is a film leader.** Its 3, 2, 1 follows what is being written: titles, description, then hashtags. It isn't a timer.
- **Colour follows the format.** Film is tungsten orange and song is daylight blue, after the two colour temperatures used to light a set.
- **One typeface, many widths.** Archivo goes from narrow poster lettering to wide buttons.
- **Works for everyone.** It has large touch targets, keyboard control, screen reader labels and reduced motion support.
