import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createRoot } from "react-dom/client";
import SocialIcon from "./SocialIcon";
import ArticleBody from "./ArticleBody";
import { getTheme, subscribeTheme, toggleTheme } from "./theme";
import {
  posts as postEntries,
  profile,
  competitionResults,
  publications,
  formatDate,
  readingTime,
} from "./data";
import "./styles.css";

const articleSources = import.meta.glob("./articles/*.html", {
  query: "?raw",
  import: "default",
  eager: true,
});
const posts = postEntries.map((post) => {
  const html = articleSources[`./articles/${post.slug}.html`];
  if (!html) throw new Error(`Missing HTML article: ${post.slug}`);
  return { ...post, html, plainText: html.replace(/<[^>]*>/g, " ") };
});

const RouterContext = createContext(null);
const categories = ["All topics", ...new Set(posts.map((post) => post.category))];

function Link({ href, onClick, children, ...props }) {
  const { navigate } = useContext(RouterContext);
  return (
    <a
      href={href}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (
          !event.defaultPrevented &&
          event.button === 0 &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          href.startsWith("/")
        ) {
          event.preventDefault();
          navigate(href);
        }
      }}
    >
      {children}
    </a>
  );
}

function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button className="theme-toggle" onClick={toggleTheme} aria-label={label} title={label}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {theme === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.4v2.3M12 19.3v2.3M2.4 12h2.3M19.3 12h2.3M5.2 5.2l1.65 1.65M17.15 17.15l1.65 1.65M5.2 18.8l1.65-1.65M17.15 6.85l1.65-1.65" />
          </>
        ) : (
          <path d="M20.4 14.1A8.6 8.6 0 1 1 9.9 3.6a6.9 6.9 0 0 0 10.5 10.5Z" />
        )}
      </svg>
    </button>
  );
}

function Header({ pathname }) {
  return (
    <header className="site-header measure">
      <nav aria-label="Main navigation">
        {[
          ["Home", "/"],
          ["Writing", "/journal"],
          ["Socials", "/socials"],
        ].map(([name, href]) => {
          const current =
            href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={current ? "page" : undefined}
            >
              {name}
            </Link>
          );
        })}
      </nav>
      <ThemeToggle />
    </header>
  );
}

function PostList({ entries, label }) {
  return (
    <ul className="post-list" aria-label={label}>
      {entries.map((post) => (
        <li key={post.slug}>
          <Link className="post-link" href={`/journal/${post.slug}`}>
            <span className="post-title">{post.title}</span>
            {post.sample ? (
              <span className="post-meta">Sample</span>
            ) : post.date ? (
              <time className="post-meta" dateTime={post.date}>
                {formatDate(post.date, true)}
              </time>
            ) : post.html ? (
              <span className="post-meta">{readingTime(post)} min read</span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Home() {
  return (
    <div className="page home-page">
      <section className="introduction" aria-labelledby="home-title">
        <h1 id="home-title">{profile.name}</h1>
        <p>{profile.intro}</p>
        <p>{profile.notes}</p>
      </section>
      <section className="writing-section" aria-labelledby="recent-title">
        <h2 id="recent-title">Writing</h2>
        <PostList entries={posts.slice(0, 3)} label="Recent writing" />
        <Link className="quiet-link all-writing" href="/journal">
          All writing
        </Link>
      </section>
      <section
        className="competitions-section"
        aria-labelledby="competitions-title"
      >
        <div className="competitions-heading">
          <h2 id="competitions-title">Competitions</h2>
          {competitionResults.sample && <span>Sample results</span>}
        </div>
        <ul className="competition-list">
          {competitionResults.entries.map((result) => (
            <li key={result.id}>
              <h3>
                <a href={result.url}>{result.name}</a>
              </h3>
              <div className="competition-result">
                <strong className="competition-rank">{result.rank}</strong>
                {result.prize && (
                  <span className="competition-prize">
                    ${result.prize.toLocaleString("en-US")}
                    <span className="visually-hidden"> prize</span>
                  </span>
                )}
              </div>
              <p>{result.note}</p>
            </li>
          ))}
        </ul>
      </section>
      <section className="publications-section" aria-labelledby="publications-title">
        <h2 id="publications-title">Publications</h2>
        <ul className="publication-list">
          {publications.map((publication) => (
            <li key={publication.id}>
              <a className="publication-link" href={publication.url}>
                <span className="publication-title">{publication.title}</span>
                <time dateTime={String(publication.year)}>{publication.year}</time>
                <span className="publication-venue">{publication.venue}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Journal({ saved }) {
  const [category, setCategory] = useState("All topics");
  const [query, setQuery] = useState("");
  const [showSaved, setShowSaved] = useState(false);
  const filtered = posts.filter(
    (post) =>
      (category === "All topics" || category === post.category) &&
      (!showSaved || saved.includes(post.slug)) &&
      `${post.title} ${post.excerpt} ${post.category}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const filteredView = category !== "All topics" || query.trim() || showSaved;
  const clear = () => {
    setCategory("All topics");
    setQuery("");
    setShowSaved(false);
  };
  return (
    <div className="page journal-page">
      <header className="page-heading">
        <h1>Writing</h1>
        <p>{profile.notes}</p>
      </header>
      <details className="filters">
        <summary>Filter notes</summary>
        <div className="filter-fields">
          <label className="search-label">
            <span>Search</span>
            <input
              type="search"
              aria-label="Search writing"
              placeholder="A word or idea"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <label className="topic-label">
            <span>Topic</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              aria-label="Filter by topic"
            >
              {categories.map((topic) => (
                <option key={topic}>{topic}</option>
              ))}
            </select>
          </label>
          <label className="saved-label">
            <input
              type="checkbox"
              checked={showSaved}
              onChange={(event) => setShowSaved(event.target.checked)}
            />{" "}
            Saved only
          </label>
        </div>
      </details>
      {filteredView && (
        <p className="filter-status" role="status">
          {filtered.length} {filtered.length === 1 ? "note" : "notes"}
          <button onClick={clear}>Clear filters</button>
        </p>
      )}
      {filtered.length ? (
        <PostList entries={filtered} label="Writing" />
      ) : (
        <div className="empty-state">
          <p>
            {showSaved && !saved.length
              ? "No saved notes yet."
              : "No notes match your search."}
          </p>
          <button className="quiet-link" onClick={clear}>
            Show all writing
          </button>
        </div>
      )}
    </div>
  );
}

function getArticleSections(blocks) {
  const usedIds = new Set();
  return blocks.flatMap((block, index) => {
    if (block.type !== "h2") return [];
    const slug =
      block.text
        .normalize("NFKD")
        .toLowerCase()
        .replace(/\p{Mark}/gu, "")
        .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
        .replace(/^-+|-+$/g, "") || "section";
    const base = `section-${slug}`;
    let id = base;
    let suffix = 2;
    while (usedIds.has(id)) id = `${base}-${suffix++}`;
    usedIds.add(id);
    return [{ id, title: block.text, index }];
  });
}

function ArticleSections({ sections }) {
  const [activeId, setActiveId] = useState("");
  const [expanded, setExpanded] = useState(false);
  const listId = useId();

  useEffect(() => {
    const headings = sections
      .map((section) => document.getElementById(section.id))
      .filter(Boolean);
    let frame = null;
    let focusedSection = null;
    let settleTimer = null;
    const update = () => {
      frame = null;
      let current = "";
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= 80) current = heading.id;
      }
      const atBottom =
        window.scrollY > 0 &&
        window.scrollY + window.innerHeight >=
          document.documentElement.scrollHeight - 2;
      if (atBottom && headings.length) current = headings.at(-1).id;
      // Keep the chosen section current through the animation and at its end,
      // including when a short page prevents it from reaching the top.
      if (focusedSection) {
        if (
          focusedSection.scrollY === null ||
          Math.abs(window.scrollY - focusedSection.scrollY) < 1
        ) {
          current = focusedSection.id;
        } else {
          focusedSection = null;
        }
      }
      setActiveId(current);
    };
    const schedule = () => {
      if (frame === null) frame = requestAnimationFrame(update);
    };
    const onScroll = () => {
      if (focusedSection?.scrollY === null) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => {
          if (focusedSection) focusedSection.scrollY = window.scrollY;
          schedule();
        }, 120);
      }
      schedule();
    };
    const onFocus = (event) => {
      if (headings.includes(event.target)) {
        focusedSection = { id: event.target.id, scrollY: null };
        onScroll();
      }
    };
    update();
    document.addEventListener("focusin", onFocus);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
    };
  }, [sections]);

  return (
    <nav className="article-sections" aria-label="Article sections" data-expanded={expanded}>
      <button
        className="outline-toggle"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded(!expanded)}
      >
        On this page <span aria-hidden="true">{expanded ? "−" : "+"}</span>
      </button>
      <ul id={listId}>
        {sections.map((section) => (
          <li key={section.id} className={section.level === 3 ? "subsection-link" : undefined}>
            <a
              href={`#${encodeURIComponent(section.id)}`}
              aria-current={activeId === section.id ? "location" : undefined}
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Article({ post, saved, onToggleSave }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const sections = useMemo(() => post.sections || getArticleSections(post.body), [post]);
  const sectionIds = new Map(sections.map(({ index, id }) => [index, id]));
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      clearTimeout(timer.current);
      setCopied(true);
      setCopyError(false);
      timer.current = setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopyError(true);
    }
  }
  return (
    <article className={`page article-page${post.html ? " technical-article" : ""}`}>
      <header className="page-heading">
        <h1>{post.title}</h1>
        <p className="article-meta">
          {post.sample ? (
            <span>Sample entry</span>
          ) : (
            <>
              {post.date && (
                <>
                  <time dateTime={post.date}>{formatDate(post.date)}</time>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{readingTime(post)} min read</span>
            </>
          )}
        </p>
      </header>
      <div className={`article-layout${sections.length ? " has-sections" : ""}`}>
        {sections.length > 0 && <ArticleSections sections={sections} />}
        {post.html ? (
          <ArticleBody html={post.html} />
        ) : (
        <div className="article-body">
          <p>{post.intro}</p>
          {post.body.map((block, index) =>
            block.type === "h2" ? (
              <h2 key={index} id={sectionIds.get(index)} tabIndex={-1}>
                {block.text}
              </h2>
            ) : block.type === "quote" ? (
              <blockquote key={index}>
                <p>{block.text}</p>
              </blockquote>
            ) : block.type === "code" ? (
              <pre key={index}>
                <code>{block.text}</code>
              </pre>
            ) : (
              <p key={index}>{block.text}</p>
            ),
          )}
        </div>
        )}
      </div>
      <div className="article-actions">
        <Link href="/journal">All writing</Link>
        <div>
          <button aria-pressed={saved} onClick={() => onToggleSave(post.slug)}>
            {saved ? "Saved" : "Save for later"}
          </button>
          <button onClick={copyLink}>
            {copied ? "Link copied" : "Copy link"}
          </button>
        </div>
      </div>
      {copyError && (
        <p className="copy-help" role="status">
          Copy the address from your browser to share this note.
        </p>
      )}
    </article>
  );
}

function Socials() {
  return (
    <div className="page prose-page">
      <h1 className="visually-hidden">Socials</h1>
      {profile.email && <p className="social-email">{profile.email}</p>}
      <nav className="social-links" aria-label="Social profiles and contact">
        {[
          ["kaggle", "Kaggle", profile.socials.kaggle],
          ["github", "GitHub", profile.socials.github],
          ["x", "X", profile.socials.x],
          ["email", "Email", profile.email && `mailto:${profile.email}`],
        ].filter(([, , href]) => href).map(([name, label, href]) => (
          <a key={name} href={href} aria-label={label} title={label}>
            <SocialIcon name={name} />
          </a>
        ))}
      </nav>
    </div>
  );
}

function NotFound() {
  return (
    <div className="page prose-page">
      <h1>Page not found</h1>
      <p>There isn’t anything at this address.</p>
      <Link className="quiet-link" href="/">
        Back to home
      </Link>
    </div>
  );
}

function App() {
  const [location, setLocation] = useState(
    () => window.location.pathname + window.location.hash,
  );
  const [saved, setSaved] = useState(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem("sajay-saved-notes") || "[]",
      );
      return Array.isArray(value)
        ? value.filter((slug) => posts.some((post) => post.slug === slug))
        : [];
    } catch {
      return [];
    }
  });
  const [storageMessage, setStorageMessage] = useState("");
  const mainRef = useRef(null);
  const firstLoad = useRef(true);
  const route = location.split("#")[0].replace(/\/$/, "") || "/";
  const pathname = route === "/about" ? "/socials" : route;
  const post = pathname.startsWith("/journal/")
    ? posts.find((entry) => entry.slug === pathname.slice(9))
    : null;
  const navigate = useCallback((href) => {
    if (window.location.pathname + window.location.hash === href) {
      window.scrollTo({ top: 0, behavior: "instant" });
      mainRef.current?.focus({ preventScroll: true });
      return;
    }
    window.history.pushState(null, "", href);
    setLocation(href);
  }, []);
  useEffect(() => {
    const onPop = () =>
      setLocation(window.location.pathname + window.location.hash);
    window.addEventListener("popstate", onPop);
    window.addEventListener("hashchange", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("hashchange", onPop);
    };
  }, []);
  useEffect(() => {
    const title = post
      ? post.title
      : pathname === "/journal"
        ? "Writing"
        : pathname === "/socials"
          ? "Socials"
          : pathname === "/"
              ? ""
              : "Page not found";
    document.title = title ? `${title} — ${profile.name}` : profile.name;
    document
      .querySelector('meta[name="description"]')
      .setAttribute(
        "content",
        post ? post.excerpt : profile.description,
      );
    const hash = location.split("#")[1];
    let target = null;
    try {
      if (hash) target = document.getElementById(decodeURIComponent(hash));
    } catch {
      // A malformed fragment should still leave the article readable.
    }
    if (target) {
      target.scrollIntoView();
      target.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
      if (!firstLoad.current) mainRef.current?.focus({ preventScroll: true });
    }
    firstLoad.current = false;
  }, [location, pathname, post]);
  const toggleSave = (slug) => {
    const next = saved.includes(slug)
      ? saved.filter((value) => value !== slug)
      : [...saved, slug];
    setSaved(next);
    try {
      localStorage.setItem("sajay-saved-notes", JSON.stringify(next));
    } catch {
      setStorageMessage(
        "Saved for this visit. Your browser has disabled persistent storage.",
      );
    }
  };
  return (
    <RouterContext.Provider value={{ navigate }}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header pathname={pathname} />
      <main id="main" className="measure" ref={mainRef} tabIndex={-1}>
        {pathname === "/" ? (
          <Home />
        ) : pathname === "/journal" ? (
          <Journal saved={saved} />
        ) : pathname === "/socials" ? (
          <Socials />
        ) : post ? (
          <Article
            key={post.slug}
            post={post}
            saved={saved.includes(post.slug)}
            onToggleSave={toggleSave}
          />
        ) : (
          <NotFound />
        )}
      </main>
      {storageMessage && (
        <div className="storage-notice" role="status">
          <span>{storageMessage}</span>
          <button onClick={() => setStorageMessage("")}>Dismiss</button>
        </div>
      )}
    </RouterContext.Provider>
  );
}

createRoot(document.getElementById("root")).render(<App />);
