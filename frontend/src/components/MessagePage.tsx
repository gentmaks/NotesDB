import type { ReactNode } from "react";
import { Link } from "react-router";
import wordmark from "../assets/logo/notesdb-wordmark-color.svg";
import { Illus, type IllusName } from "./Illus";
import { Waves } from "./Waves";
import s from "./MessagePage.module.css";

/** An illustration placed beside the message. `left` and `top` are CSS lengths measured from the message block's top-left corner. */
export interface MessageArt {
  name: IllusName;
  width: number;
  height?: number;
  /** Clockwise degrees. */
  rotate?: number;
  left: string;
  top: string;
}

/** A 270 by 202.5 scene to the right of the message, as on 6.4, 7.6, 11.1 and 11.3. */
export function sceneArt(name: IllusName, top = -42.75): MessageArt {
  return { name, width: 270, height: 202.5, left: "calc(100% + 25px)", top: `${top}px` };
}

/** A sticker whose centre sits 100px to the right of the message and a little above its middle, as on 1.2 to 1.5. */
export function stickerArt(name: IllusName, size: number, rotate: number, lift = 26): MessageArt {
  return { name, width: size, rotate, left: `calc(100% + ${100 - size / 2}px)`, top: `calc(50% - ${lift + size / 2}px)` };
}

interface MessagePageProps {
  title: string;
  /** The explanation under the title. */
  children: ReactNode;
  /** Buttons, main action first. */
  actions?: ReactNode;
  /** Small print under the buttons, e.g. an error reference. */
  footnote?: ReactNode;
  art?: MessageArt;
  /** Which side the three wave lines start from. */
  waves?: "left" | "right";
  /**
   * "app" (default): shown below the signed-in top bar. "standalone": a
   * whole screen of its own with only the NotesDB wordmark at the top, for
   * people who are not signed in.
   */
  frame?: "app" | "standalone";
  /** Announce the message when it appears (used for status pages reached without a click). */
  live?: boolean;
}

/**
 * The near-empty message screens (sign-in states, upload locked, published,
 * errors): a short message block on the three wave lines, with an
 * illustration beside it.
 */
export function MessagePage({ title, children, actions, footnote, art, waves = "left", frame = "app", live = false }: MessagePageProps) {
  const standalone = frame === "standalone";
  const message = (
    <div className={s.body} role={live ? "status" : undefined}>
      <h1 className="heading h36">{title}</h1>
      <p className={s.text}>{children}</p>
      {actions && <div className={s.actions}>{actions}</div>}
      {footnote && <p className={s.footnote}>{footnote}</p>}
      {art && (
        <Illus name={art.name} width={art.width} height={art.height} rotate={art.rotate} className={s.art} style={{ left: art.left, top: art.top }} />
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className={s.screen}>
        <Waves side={waves} />
        <header className={s.header}>
          <Link to="/" aria-label="NotesDB home">
            <img src={wordmark} alt="" width={131.72} height={24} />
          </Link>
        </header>
        <main id="main" className={s.center}>
          {message}
        </main>
      </div>
    );
  }
  return (
    <div className={s.page}>
      <Waves side={waves} offsetTop={75} />
      {message}
    </div>
  );
}
