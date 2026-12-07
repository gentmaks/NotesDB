import { useEffect, useState, type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router";
import wordmark from "../assets/logo/notesdb-wordmark-color.svg";
import { AccountMenu } from "./AccountMenu";
import { Button } from "./Button";
import s from "./TopBar.module.css";

/** Figma: TopBar. Shown on every signed-in page. */
export function TopBar() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { pathname } = useLocation();
  const current = pathname === "/search" ? (params.get("q") ?? "") : "";
  const [query, setQuery] = useState(current);
  // The box follows the search being shown (a suggestion was followed, Back was pressed).
  useEffect(() => setQuery(current), [current]);

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const q = query.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
  }

  return (
    <header className={s.bar}>
      <Link to="/" className={s.logo} aria-label="NotesDB home">
        <img src={wordmark} alt="" width={131.72} height={24} />
      </Link>
      <nav className={s.nav} aria-label="Main">
        <NavLink to="/" end className={s.navLink}>
          Courses
        </NavLink>
        <NavLink to="/my-notes" className={s.navLink}>
          My notes
        </NavLink>
      </nav>
      <form className={s.search} role="search" onSubmit={onSearch}>
        <input
          className={s.searchInput}
          type="search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search notes, topics and courses"
          aria-label="Search notes, topics and courses"
          autoComplete="off"
        />
      </form>
      <Button to="/upload">Upload note</Button>
      <AccountMenu />
    </header>
  );
}
