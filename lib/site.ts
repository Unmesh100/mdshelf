/** Site name and home page copy. */
export const SITE = {
  name: "mdshelf",
  url: "https://mdshelf.netlify.app",
  tagline: "Books and Practice for Software Engineers",
  description:
    "Six free books on coding, system design, objects, machine learning, generative AI and mobile apps, and four rooms in your browser to practise what they teach.",
};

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
