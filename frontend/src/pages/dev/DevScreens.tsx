import s from "./Dev.module.css";

/**
 * Sample-data mode only: every screen of the Figma file with a link that
 * opens it in the right situation. The links reload the page, because the
 * "?mock=" switches are read once when the app starts (see src/main.tsx).
 */
interface ScreenLink {
  id: string;
  name: string;
  /** Address to open, or null when the screen is reached by an action instead. */
  href: string | null;
  how?: string;
}

const GROUPS: ReadonlyArray<{ title: string; screens: ScreenLink[] }> = [
  {
    title: "1 Sign in",
    screens: [
      { id: "1.1", name: "Sign in", href: "/signin?mock=signedOut" },
      { id: "1.2", name: "Redirecting to Colby sign-in", href: "/signin/redirect?mock=signedOut", how: "Moves on by itself after about two seconds." },
      { id: "1.3", name: "Not a Colby account", href: "/signin/redirect?mock=signedOut,wrongAccount" },
      { id: "1.4", name: "Sign-in did not finish", href: "/signin/redirect?mock=signedOut,signInFails" },
      { id: "1.5", name: "Signed out", href: "/signed-out?mock=signedOut" },
    ],
  },
  {
    title: "2 First-time setup",
    screens: [
      { id: "2.1", name: "Welcome and confirm details", href: "/setup?mock=firstTime,training1" },
      { id: "2.2", name: "Display preferences", href: "/setup/preferences?mock=firstTime,training1" },
      { id: "2.3", name: "Accessibility training", href: "/setup/training?mock=firstTime,training1" },
      { id: "2.4", name: "Training module", href: "/setup/training/alt-text?mock=firstTime,training1" },
      { id: "2.5", name: "Setup complete", href: "/setup/complete?mock=firstTime" },
    ],
  },
  {
    title: "3 Courses home",
    screens: [
      { id: "3.1", name: "Courses home", href: "/?mock=reset" },
      { id: "3.2", name: "No courses yet", href: "/?mock=noCourses,training1" },
    ],
  },
  {
    title: "4 Course",
    screens: [
      { id: "4.1", name: "Course", href: "/courses/1?mock=reset" },
      { id: "4.2", name: "Course, filtered", href: "/courses/1?topic=8&q=BCNF&mock=reset" },
      { id: "4.3", name: "Course with no notes", href: "/courses/1?mock=emptyCourse" },
    ],
  },
  {
    title: "5 Note",
    screens: [
      { id: "5.1", name: "Note, web page", href: "/notes/1?mock=reset" },
      { id: "5.2", name: "Note, PDF", href: "/notes/1?view=pdf&mock=reset" },
      { id: "5.3", name: "Note, as its author", href: "/notes/3?mock=reset" },
      { id: "5.4", name: "Delete confirmation", href: "/notes/3?mock=reset", how: "Choose Delete in the author bar." },
    ],
  },
  {
    title: "6 Upload",
    screens: [
      { id: "6.1", name: "Choose files", href: "/upload?mock=reset" },
      { id: "6.2", name: "Files added", href: "/upload?mock=reset", how: "Add one or more photos." },
      { id: "6.3", name: "Details", href: "/upload?mock=reset", how: "Add a file, then Continue." },
      { id: "6.4", name: "Upload locked", href: "/upload?mock=training1" },
    ],
  },
  {
    title: "7 Processing and review",
    screens: [
      { id: "7.1", name: "Processing", href: "/notes/95/processing?mock=reset" },
      { id: "7.2", name: "Review transcription", href: "/notes/93/review?mock=reset" },
      { id: "7.3", name: "Review figures", href: "/notes/93/review/figures?mock=reset" },
      { id: "7.4", name: "Topics, visibility and publish", href: "/notes/93/publish?mock=reset", how: "Verify the figures first, or Publish stays unavailable." },
      { id: "7.5", name: "Processing failed", href: "/notes/93/processing?mock=failedNote" },
      { id: "7.6", name: "Published", href: "/notes/3/published?mock=reset" },
    ],
  },
  {
    title: "8 My notes",
    screens: [
      { id: "8.1", name: "My notes", href: "/my-notes?mock=reset" },
      { id: "8.2", name: "Nothing uploaded yet", href: "/my-notes?mock=noUploads" },
    ],
  },
  {
    title: "9 Search",
    screens: [
      { id: "9.1", name: "Search results", href: "/search?q=bcnf+decomposition&course=1&mock=reset" },
      { id: "9.2", name: "No results", href: "/search?q=bcnf+decompostion&course=1&mock=reset" },
    ],
  },
  {
    title: "10 Settings and account",
    screens: [
      { id: "10.1", name: "Settings", href: "/settings?mock=reset" },
      { id: "10.2", name: "Account menu", href: "/?mock=reset", how: "Choose the initials at the top right." },
    ],
  },
  {
    title: "11 System states",
    screens: [
      { id: "11.1", name: "Page not found", href: "/no-such-page?mock=reset" },
      { id: "11.2", name: "Not in this course", href: "/courses/1?mock=noCourses" },
      { id: "11.3", name: "Something went wrong", href: "/?mock=failing" },
      { id: "11.4", name: "Offline", href: "/?mock=offline" },
      { id: "11.5", name: "Loading", href: "/?mock=delay4000" },
      { id: "11.6", name: "Messages, field errors and session ending", href: "/dev/patterns", how: "For the live card, open any page with ?mock=sessionEnding." },
    ],
  },
];

export function DevScreens() {
  return (
    <main className={s.page}>
      <h1 className="heading h34">NotesDB screens</h1>
      <p className={s.lead}>
        Every screen in the Figma file, running on sample data. Each link opens the screen in the situation it was drawn in.{" "}
        <a href="/?mock=reset">Reset the sample data</a> to go back to the everyday state.
      </p>
      <div className={s.groups}>
        {GROUPS.map((group) => (
          <section key={group.title} className={s.group}>
            <h2 className="heading h20">{group.title}</h2>
            <ul className={s.list}>
              {group.screens.map((screen) => (
                <li key={screen.id} className={s.row}>
                  <span className={s.id}>{screen.id}</span>
                  <span className={s.words}>
                    {screen.href ? <a href={screen.href}>{screen.name}</a> : screen.name}
                    {screen.how && <span className={s.how}>{screen.how}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
