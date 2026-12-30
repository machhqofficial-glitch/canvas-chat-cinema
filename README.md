# Canvas Chat Cinema

Build a web app called "NovaStudio"—a Gemini-style multimodal AI workspace with a clean dark/light UI, collapsible sidebar, chat history, streaming responses, attachment uploads, image generation, and an async video-generation studio with job polling and an MP4 player.

Include subscription plans (Free, Plus, Pro) with a credit balance per user, daily rate limits, and a public showcase/publish gallery (shareable links + download).

Route all AI calls through server-side edge/API functions using environment variables (never expose API keys in client code), wired to an LLM/router API for chat and prompt-rewriting, plus async media endpoints for images and video.

Include an Admin Dashboard (restricted strictly to users with role = 'admin') showing total users, active plans, generation jobs, credit adjustments, model toggles, user ban/suspend controls, and a moderation queue for published videos.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://canvas-chat-cinema.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4a1f183d-2b47-4fd9-9886-fd3420caca41).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
