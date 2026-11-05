import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { posts, profile } from "../src/data.js";

const output = new URL("../dist/", import.meta.url);
const template = await readFile(new URL("index.html", output), "utf8");
const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

function pageHtml({ title, description = profile.description, article = false }) {
  const pageTitle = escapeHtml(title ? `${title} — ${profile.name}` : profile.name);
  const pageDescription = escapeHtml(description);
  return template
    .replace(/<title>[^<]*<\/title>/, `<title>${pageTitle}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*("\s*\/?>)/, `$1${pageDescription}$2`)
    .replace(/(<meta\s+property="og:title"\s+content=")[^"]*("\s*\/?>)/, `$1${pageTitle}$2`)
    .replace(/(<meta\s+property="og:description"\s+content=")[^"]*("\s*\/?>)/, `$1${pageDescription}$2`)
    .replace(/(<meta\s+property="og:type"\s+content=")[^"]*("\s*\/?>)/, `$1${article ? "article" : "website"}$2`);
}

const pages = [
  { path: "", title: "" },
  { path: "journal", title: "Writing" },
  { path: "socials", title: "Socials" },
  { path: "about", title: "Socials" },
];

for (const post of posts) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(post.slug)) {
    throw new Error(`Invalid article slug: ${post.slug}`);
  }
  // An article's filename and slug share one convention for routing and loading.
  await readFile(new URL(`../src/articles/${post.slug}.html`, import.meta.url));
  pages.push({
    path: `journal/${post.slug}`,
    title: post.title,
    description: post.excerpt,
    article: true,
  });
}

// Pages serves directories directly; these entries make deep links return 200.
for (const page of pages) {
  const directory = new URL(page.path ? `${page.path}/` : "./", output);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL("index.html", directory), pageHtml(page));
}

await writeFile(new URL("404.html", output), pageHtml({ title: "Page not found" }));
await writeFile(new URL(".nojekyll", output), "");
console.log(`Prepared ${pages.length} page entries and 404.html in ${fileURLToPath(output)}`);
