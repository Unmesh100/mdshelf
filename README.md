# mdshelf

Open source programming books, and the site that turns folders of markdown into a book-like library. Built with Next.js (App Router) and TypeScript.

## The books

| Book | What is inside |
| --- | --- |
| [Problem Patterns](content/problem-patterns) | Fifteen chapters on the ideas behind common coding problems. Each has worked problems in Python and JavaScript, the reasoning and cost, and exercises. |
| [The Handbook](content/handbook) | How to use mdshelf: adding books, what the markdown can do, and a worked example. |

<details>
<summary>Chapters in Problem Patterns</summary>

1. [Two Indices](content/problem-patterns/01_Two_Indices.md)
2. [Sliding Windows](content/problem-patterns/02_Sliding_Windows.md)
3. [Hash Lookups](content/problem-patterns/03_Hash_Lookups.md)
4. [Running Totals](content/problem-patterns/04_Running_Totals.md)
5. [Intervals](content/problem-patterns/05_Intervals.md)
6. [Binary Search](content/problem-patterns/06_Binary_Search.md)
7. [Stacks](content/problem-patterns/07_Stacks.md)
8. [Heaps](content/problem-patterns/08_Heaps.md)
9. [Linked Lists](content/problem-patterns/09_Linked_Lists.md)
10. [Trees and Tries](content/problem-patterns/10_Trees_And_Tries.md)
11. [Graphs](content/problem-patterns/11_Graphs.md)
12. [Backtracking](content/problem-patterns/12_Backtracking.md)
13. [Dynamic Programming](content/problem-patterns/13_Dynamic_Programming.md)
14. [Greedy Choices](content/problem-patterns/14_Greedy_Choices.md)
15. [Bits and Numbers](content/problem-patterns/15_Bits_And_Numbers.md)

</details>

You can read the chapters on GitHub or run the site for the full layout.

## Features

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

[The Handbook](content/handbook) covers the details. Only publish content you own or have permission to share.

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

Issues and pull requests are welcome, for the code and for the books. Text, code and figures must be your own work. Run `npm run lint` and `npm run build` before opening a pull request.

## License

[MIT](LICENSE), covering the code and the books in `content/`. Adapted third-party code is listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
