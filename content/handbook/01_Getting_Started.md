# 01. Getting Started

mdshelf turns folders of markdown into a small library. Each folder is a book, each numbered file is a chapter, and the site takes care of covers, navigation, outlines and search.

![A content folder on the left becomes a book with three chapters on the right](folder-to-book.svg)
<p align="center">Figure 1: One folder becomes one book</p>

## Run it locally

You need Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Edits to a chapter show up when you reload the page.

## Add a book

1. Create a folder inside `content/`, for example `content/field-notes`.
2. Add chapters named with a leading number, such as `01_First_Steps.md`.
3. Describe the book in `lib/books.json`.

```json
{
  "slug": "field-notes",
  "folder": "field-notes",
  "title": "Field Notes",
  "short": "Field Notes",
  "description": "Things worth writing down.",
  "accent": "#2a43c4",
  "motif": "contours"
}
```

The `accent` colour is used for the cover, active links and reading progress. The `motif` picks the line drawing on the cover.

| Motif | What it looks like |
| --- | --- |
| `network` | Points joined to their neighbours |
| `arrays` | Rows of cells with arcs between them |
| `classes` | Three connected boxes |
| `contours` | Nested ellipses |
| `burst` | Lines radiating from a centre |
| `devices` | Three overlapping screens (the default) |

## Publish it

`npm run build` writes a fully static site to `out/`, which any static host can serve.

> Only publish writing you own or have permission to share. The licence on this project covers its code and the books that come with it, not the books you add.
