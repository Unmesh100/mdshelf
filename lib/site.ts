/** Site name and home page copy. */
export const SITE = {
  name: "mdshelf",
  url: "https://mdshelf.unmesh100.in",
  tagline: "Books and Practice for Software Engineers",
  description:
    "Six books on coding, system design, objects, machine learning, generative AI and mobile apps, and four rooms in your browser to practise what they teach. One price, paid once.",
};

/**
 * Where the account service (a separate server, kept in its own repository) is reached. Set
 * NEXT_PUBLIC_API_URL when building for a real host; it is fixed into the pages at build time.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000").replace(/\/+$/, "");

/**
 * The plan as the pages word it. What is actually charged is set by the account
 * service; change both together.
 */
export const PLAN = {
  price: "₹150",
  terms: "paid once",
} as const;

/** The GitHub repository behind this site (linked from the header, menu and footer). */
export const REPO = {
  owner: "Unmesh100",
  name: "mdshelf",
  url: "https://github.com/Unmesh100/mdshelf",
} as const;

/** GitHub Sponsors page for the work behind this site (linked from the menu and footer). */
export const SPONSOR = {
  url: `https://github.com/sponsors/${REPO.owner}`,
} as const;

/**
 * Whether this copy of the site has a desk (server/), which looks things up elsewhere.
 * next.config.ts sets it from whether there was a context.dev key when the site was built.
 */
export const DESK_OPEN = process.env.NEXT_PUBLIC_DESK === "open";
