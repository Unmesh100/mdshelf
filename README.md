# mdshelf

Turn folders of markdown into a static, book-like reading site. Built with Next.js (App Router) and TypeScript.

- Each folder is a book with its own colour, cover and chapter navigation
- Maths (KaTeX), syntax highlighting (Shiki) and language tabs that remember the reader's choice
- Interview-style transcripts, zoomable figures and an "On this page" outline
- Search across chapters and headings with ⌘K
- Light and dark themes, and support for `prefers-reduced-motion`
- Exports to plain static files

## Quick start

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev      # http://localhost:3000 (also reachable from devices on the same Wi-Fi)
npm run build    # static export to out/
npm start        # serve out/
```

## Add your own books

1. Create a folder in `content/` with chapters named `NN_Title.md`. Keep images beside them.
2. Add the book to `lib/books.json`.
3. Set the site name, home page copy and repository link in `lib/site.ts`.

The sample book in `content/handbook/` covers the details. Only publish content you own or have permission to share.

## How it works

| Path | Purpose |
| --- | --- |
| `content/` | The books: one folder each, with chapters and images. |
| `lib/books.json` | Book list: slug, folder, title, description, accent colour, cover motif. |
| `lib/site.ts` | Site name, home page copy and repository link. |
| `lib/content.ts` | Reads chapters from each book folder and builds navigation. |
| `lib/markdown.ts` | unified pipeline: GFM, KaTeX maths, Shiki highlighting, language tabs, image sizing, outline. |
| `app/[book]/[chapter]/page.tsx` | Chapter page with sidebar, outline and previous/next links. |
| `app/search-index.json/route.ts` | Static search index (chapters and section headings). |
| `scripts/sync-assets.mjs` | Copies book images to `public/content/` before `dev` and `build`. |
| `components/` | Header, menu, search, covers, navigation and article behaviour. |
| `app/globals.css` | Design tokens, article styles, covers and motion. |

### Markdown conventions

- The chapter's `# 01. Title` becomes the page title. A hand-written list of anchor links under it is dropped, because the outline replaces it.
- Consecutive `### Python` / `### JavaScript` / `### Java` / `### C++` headings (or bold labels such as `**Kotlin**`) followed by code blocks become one tabbed group.
- `**Candidate:**` and `**Interviewer:**` lines are rendered as a transcript.
- Currency like `$100` is not parsed as maths; `$O(n^2)$` is.
- Unknown `<key:value>`-style text outside code is escaped instead of being treated as HTML.
- One-line `$$ … $$` formulas become display maths.

## Contributing

Issues and pull requests are welcome. Run `npm run lint` and `npm run build` before opening a pull request.

## License

[MIT](LICENSE), covering the code and the sample book. Adapted third-party code is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
