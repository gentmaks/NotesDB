import { useEffect, useRef } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useCurrentUser } from "../../api/hooks";
import wordmark from "../../assets/logo/notesdb-wordmark-color.svg";
import { Button } from "../../components/Button";
import { Illus } from "../../components/Illus";
import { Waves } from "../../components/Waves";
import { ClassGraph } from "./ClassGraph";
import s from "./SignIn.module.css";

/**
 * Figma 1.1 Sign in. One action only and no fields: the button starts
 * sign-in with the person's Colby account (Google, then Colby's Okta).
 */
export function SignIn() {
  const user = useCurrentUser();
  const location = useLocation();
  const from = (location.state as { from?: unknown } | null)?.from;
  const waves = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);

  // The wave lines run behind the picture; where they cross the caption they are dimmed so the words stay easy to read.
  useEffect(() => {
    const layer = waves.current;
    const picture = hero.current;
    const words = caption.current;
    if (!layer || !picture || !words) return;
    const dim = () => {
      const page = layer.getBoundingClientRect();
      const a = picture.getBoundingClientRect();
      const c = words.getBoundingClientRect();
      const mask = `radial-gradient(ellipse ${a.width / 2 + 40}px ${c.height / 2 + 46}px at ${a.left + a.width / 2 - page.left}px ${c.top + c.height / 2 - page.top}px, rgb(0 0 0 / 0.16) 0, rgb(0 0 0 / 0.16) 55%, #000 100%)`;
      layer.style.maskImage = mask;
      layer.style.setProperty("-webkit-mask-image", mask);
    };
    dim();
    const observer = new ResizeObserver(dim);
    observer.observe(picture);
    observer.observe(document.documentElement);
    return () => observer.disconnect();
  }, [user.isPending]);

  if (user.isPending) return null;
  if (user.data) return <Navigate to={typeof from === "string" ? from : "/"} replace />;

  return (
    <div className={s.page}>
      <div ref={waves} className={s.waves}>
        <Waves />
      </div>

      <header className={s.top}>
        <img src={wordmark} alt="NotesDB" width={241.48} height={44} />
      </header>

      <div className={s.decos} aria-hidden="true">
        <Illus name="sticker/pencil" width={52} rotate={27} className={s.pencil} />
        <Illus name="sticker/bulb" width={76} rotate={17} className={s.bulb} />
      </div>

      <main id="main" className={s.shell}>
        <section ref={hero} className={s.hero} aria-label="How NotesDB works">
          <ClassGraph />
          <p ref={caption} className={s.caption}>
            One clean note, shared with your whole class.
          </p>
        </section>

        <section className={s.tile} aria-labelledby="signin-title">
          <Illus name="mule/reading" width={116} />
          <h1 id="signin-title" className={s.title}>
            Sign in
          </h1>
          <Button to="/signin/redirect" state={location.state} className={s.button}>
            Continue with your Colby account
          </Button>
          <p className={s.only}>Only @colby.edu accounts can access NotesDB.</p>
          <hr className={s.rule} />
          <p className={s.foot}>
            <Link to="/accessibility">Accessibility statement</Link>
            <span aria-hidden="true" className={s.dot}>{"   ·   "}</span>
            <Link to="/help">Help</Link>
            <span aria-hidden="true" className={s.dot}>{"   ·   "}</span>
            <Link to="/privacy">Privacy</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
