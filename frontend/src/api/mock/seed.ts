/**
 * Sample data for the mock API. It reproduces the content of the Figma
 * screens (Papa Owusu, a student in four Fall 2026 courses) so the app can be
 * demoed and developed with no backend running.
 */
import type { NoteBlock, NoteFormat, NoteStatus, SourceType, Visibility } from "../types";

export interface SeedUser {
  id: number;
  name: string;
  email: string;
  role: "student" | "professor" | "admin";
}

export interface SeedCourse {
  id: number;
  code: string;
  title: string;
  term: string;
  ownerProfessorId: number;
  studentCount: number;
}

export interface SeedTopic {
  id: number;
  courseId: number;
  name: string;
  parentTopicId: number | null;
}

export interface SeedNote {
  id: number;
  title: string;
  authorId: number;
  courseId: number;
  lectureDate: string;
  /** When the note was uploaded. */
  createdAt: string;
  /** When it became visible to others; "New in your courses" sorts by this. Defaults to createdAt. */
  publishedAt?: string;
  sourceType: SourceType;
  status: NoteStatus;
  visibility: Visibility;
  topicIds: number[];
  /** Topic chips shown on the note that are not part of the course's topic tree. */
  extraTopicNames?: string[];
  tags: string[];
  formats: NoteFormat[];
  accessibilityScore?: number;
  content?: NoteBlock[];
  texSource?: string;
  relatedIds?: number[];
  failureMessage?: string;
  /** A passage of the note's text, for search. Sample notes without one are found by title, topic and tag only. */
  body?: string;
  /** Section headings. The search box on a course page looks in these as well as the title. */
  headings?: string[];
}

export const ME = 1;

/**
 * Papa, Gent and Andrew are the project team; the other students are made up.
 * The professors are the people listed for these courses at Colby: CS 330 and
 * CS 231 from the Computer Science department's Fall 2026 course list, MA 253
 * and PH 141 from the Colby catalogue (MA 253 has several instructors; one is
 * shown).
 * Every email address here is invented sample data. The ones for real people
 * deliberately do not follow the real Colby pattern, so none of them is
 * anyone's actual address. Only the signed-in student's is ever shown.
 */
export const users: SeedUser[] = [
  { id: 1, name: "Papa Owusu", email: "pwu27@colby.edu", role: "student" },
  { id: 2, name: "Gent Maksutaj", email: "gmak27@colby.edu", role: "student" },
  { id: 6, name: "Andrew Defor", email: "adef27@colby.edu", role: "student" },
  { id: 3, name: "Lena Park", email: "lpark28@colby.edu", role: "student" },
  { id: 4, name: "Sam Ortiz", email: "sortiz27@colby.edu", role: "student" },
  { id: 5, name: "Priya Nair", email: "pnair28@colby.edu", role: "student" },
  { id: 101, name: "Prof. S. Doore", email: "prof.doore@colby.edu", role: "professor" },
  { id: 102, name: "Prof. N. Al Madi", email: "prof.almadi@colby.edu", role: "professor" },
  { id: 103, name: "Prof. T. Friedmann", email: "prof.friedmann@colby.edu", role: "professor" },
  { id: 104, name: "Prof. J. McCoy", email: "prof.mccoy@colby.edu", role: "professor" },
];

export const TERM = "Fall 2026";

export const courses: SeedCourse[] = [
  { id: 1, code: "CS 330", title: "Database Design, Development and Deployment", term: TERM, ownerProfessorId: 101, studentCount: 31 },
  { id: 2, code: "CS 231", title: "Data Structures and Algorithms", term: TERM, ownerProfessorId: 102, studentCount: 44 },
  { id: 3, code: "MA 253", title: "Linear Algebra", term: TERM, ownerProfessorId: 103, studentCount: 28 },
  { id: 4, code: "PH 141", title: "Foundations of Mechanics", term: TERM, ownerProfessorId: 104, studentCount: 36 },
];

/** Course ids the signed-in student is enrolled in. */
export const enrolledCourseIds = [1, 2, 3, 4];

/** "N new this week" on the course cards. */
export const newThisWeek: Record<number, number> = { 1: 3, 2: 5, 3: 1, 4: 0 };

export const tagsByCourse: Record<number, string[]> = {
  1: ["exam review", "lab", "midterm", "worked examples"],
  2: ["exam review", "lab", "worked examples"],
  3: ["exam review", "proofs", "worked examples"],
  4: ["exam review", "lab", "problem set"],
};

let topicId = 0;
const t = (courseId: number, name: string, parentTopicId: number | null = null): SeedTopic => ({
  id: ++topicId,
  courseId,
  name,
  parentTopicId,
});

// CS 330 topic ids are referenced by the notes below, so keep this order.
export const topics: SeedTopic[] = [
  t(1, "Data modeling"), // 1
  t(1, "ER diagrams", 1), // 2
  t(1, "Relational model", 1), // 3
  t(1, "SQL"), // 4
  t(1, "Joins", 4), // 5
  t(1, "Aggregation", 4), // 6
  t(1, "Subqueries", 4), // 7
  t(1, "Normalization"), // 8
  t(1, "Transactions"), // 9
  t(1, "Indexing"), // 10
  t(1, "NoSQL and MongoDB"), // 11
  // CS 231
  t(2, "Complexity"), // 12
  t(2, "Lists, stacks and queues"), // 13
  t(2, "Trees"), // 14
  t(2, "Hashing"), // 15
  t(2, "Sorting"), // 16
  t(2, "Graphs"), // 17
  t(2, "Dynamic programming"), // 18
  // MA 253
  t(3, "Systems of equations"), // 19
  t(3, "Vector spaces"), // 20
  t(3, "Linear maps"), // 21
  t(3, "Determinants"), // 22
  t(3, "Eigenvalues"), // 23
  t(3, "Orthogonality"), // 24
  // PH 141
  t(4, "Kinematics"), // 25
  t(4, "Newton's laws"), // 26
  t(4, "Energy"), // 27
  t(4, "Momentum"), // 28
  t(4, "Rotation"), // 29
];

const FIGURE_1 =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 168" width="560" height="168" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="14">
<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#0646c3"/></marker></defs>
<g fill="#fff" stroke="#012169" stroke-width="1.5"><rect x="24" y="24" width="220" height="46" rx="6"/><rect x="396" y="24" width="140" height="46" rx="6"/><rect x="396" y="100" width="140" height="46" rx="6"/></g>
<path d="M134 24v46" stroke="#8090b4"/>
<g fill="#0f1b3d" text-anchor="middle"><text x="79" y="52">student_id</text><text x="189" y="52">course_id</text><text x="466" y="52">room</text><text x="466" y="128">instructor</text></g>
<g fill="none" stroke="#0646c3" stroke-width="1.5" marker-end="url(#a)"><path d="M244 47H394"/><path d="M189 70V123H394"/></g>
</svg>`,
  );

const NORMALIZATION_CONTENT: NoteBlock[] = [
  { type: "heading", text: "1. Functional dependencies" },
  {
    type: "paragraph",
    text:
      "A functional dependency X → Y holds on a relation R when any two rows that agree on every attribute of X also agree on every attribute of Y. " +
      "Dependencies come from the meaning of the data, not from the rows that happen to be in the table today, so we read them off the requirements. " +
      "In Enrollment(student_id, course_id, instructor, room) each course has one instructor, so course_id → instructor, while a student may take many courses.",
  },
  {
    type: "equation",
    spoken: "X arrow Y holds if and only if, for all rows t one and t two in r, t one of X equals t two of X implies t one of Y equals t two of Y.",
    mathml:
      '<math display="block"><mrow><mi>X</mi><mo>→</mo><mi>Y</mi><mspace width="1em"/><mo>⟺</mo><mspace width="1em"/><mo>∀</mo><msub><mi>t</mi><mn>1</mn></msub><mo>,</mo><msub><mi>t</mi><mn>2</mn></msub><mo>∈</mo><mi>r</mi><mo>:</mo><mspace width="0.5em"/><msub><mi>t</mi><mn>1</mn></msub><mo>[</mo><mi>X</mi><mo>]</mo><mo>=</mo><msub><mi>t</mi><mn>2</mn></msub><mo>[</mo><mi>X</mi><mo>]</mo><mo>⇒</mo><msub><mi>t</mi><mn>1</mn></msub><mo>[</mo><mi>Y</mi><mo>]</mo><mo>=</mo><msub><mi>t</mi><mn>2</mn></msub><mo>[</mo><mi>Y</mi><mo>]</mo></mrow></math>',
  },
  {
    type: "paragraph",
    text:
      "The closure X⁺ is every attribute we can reach from X by applying the dependencies again and again. " +
      "If X⁺ contains all the attributes of R then X is a superkey, and a superkey with nothing to spare is a candidate key. " +
      "Computing closures is the one tool we need for every normal form check that follows.",
  },
  { type: "heading", text: "2. Decomposing to BCNF" },
  {
    type: "paragraph",
    text:
      "A relation is in Boyce-Codd normal form when the left side of every non-trivial dependency is a superkey. " +
      "To fix a violation X → Y, split R into one table holding X and Y and another holding everything except Y, then check each piece again. " +
      "Every split is lossless because the shared attributes X are a key of the first piece.",
  },
  {
    type: "figure",
    figureId: 1,
    label: "Figure 1",
    caption: "Figure 1. Dependency diagram for the Enrollment relation. Alt text verified by the author.",
    altText:
      "A dependency diagram. The box student_id plus course_id points to the box room. The box course_id points on its own to the box instructor, showing a partial dependency.",
    imageUrl: FIGURE_1,
  },
  {
    type: "paragraph",
    text:
      "Here course_id → instructor breaks BCNF because course_id alone is not a key of Enrollment. " +
      "Splitting gives Teaches(course_id, instructor) and Enrollment(student_id, course_id, room), and both are now in BCNF. " +
      "The price is a join whenever we want a student's instructor.",
  },
];

const NORMALIZATION_TEX = String.raw`\documentclass{article}
\usepackage{amsmath, amssymb}
\title{Normalization: 1NF to BCNF}
\author{Gent Maksutaj}
\date{November 18, 2026}

\begin{document}
\maketitle

\section{Functional dependencies}
A functional dependency $X \to Y$ holds on a relation $R$ when any two rows
that agree on every attribute of $X$ also agree on every attribute of $Y$.

\[
  X \to Y \iff \forall t_1, t_2 \in r :\; t_1[X] = t_2[X] \Rightarrow t_1[Y] = t_2[Y]
\]

The closure $X^{+}$ is every attribute we can reach from $X$ by applying the
dependencies again and again.

\section{Decomposing to BCNF}
A relation is in Boyce-Codd normal form when the left side of every
non-trivial dependency is a superkey.

\begin{figure}[h]
  \centering
  \includegraphics[width=0.8\linewidth]{figure-1.png}
  \caption{Dependency diagram for the Enrollment relation.}
\end{figure}

\end{document}
`;

/* ---- Review sample (7.2 to 7.4): the student's own "Normalization" note ---- */

const FIGURE_2 =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 168" width="560" height="168" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif" font-size="13">
<g fill="#fff" stroke="#012169" stroke-width="1.5"><rect x="24" y="22" width="212" height="124" rx="6"/><rect x="276" y="22" width="260" height="124" rx="6"/></g>
<g fill="#eef4ff"><path d="M25 52V28a5 5 0 0 1 5-5h200a5 5 0 0 1 5 5v24z"/><path d="M277 52V28a5 5 0 0 1 5-5h248a5 5 0 0 1 5 5v24z"/></g>
<g stroke="#8090b4"><path d="M24 52h212M24 84h212M24 115h212M118 52v94M276 52h260M276 84h260M276 115h260M362 52v94M452 52v94"/></g>
<g fill="#012169" font-weight="600"><text x="36" y="42">Teaches</text><text x="288" y="42">Enrollment</text></g>
<g fill="#0f1b3d"><text x="36" y="73">course_id</text><text x="130" y="73">instructor</text><text x="36" y="104">CS 330</text><text x="130" y="104">Doore</text><text x="36" y="135">CS 231</text><text x="130" y="135">Al Madi</text>
<text x="288" y="73">student_id</text><text x="374" y="73">course_id</text><text x="464" y="73">room</text><text x="288" y="104">1042</text><text x="374" y="104">CS 330</text><text x="464" y="104">Davis 201</text><text x="288" y="135">1042</text><text x="374" y="135">CS 231</text><text x="464" y="135">Davis 117</text></g>
</svg>`,
  );

const REVIEW_TEX = String.raw`\documentclass{article}
\usepackage{amsmath, amssymb, graphicx}
\title{Normalization: 1NF to BCNF}
\author{Papa Owusu}
\date{November 18, 2026}

\begin{document}
\maketitle

\section{Functional dependencies}
A functional dependency $X \to Y$ holds on a relation $R$ when any two rows
that agree on every attribute of $X$ also agree on every attribute of $Y$.
Dependencies come from the meaning of the data, not from the rows that
happen to be in the table today, so we read them off the requirements.

\[
  X \to Y \iff \forall t_1, t_2 \in r :\; t_1[X] = t_2[X] \Rightarrow t_1[Y] = t_2[Y]
\]

The closure $X^{+}$ is every attribute we can reach from $X$ by applying the
dependencies again and again. If $X^{+}$ contains all the attributes of $R$
then $X$ is a superkey, and a superkey with nothing to spare is a candidate key.

\section{Decomposing to BCNF}
A relation is in Boyce-Codd normal form when the left side of every
non-trivial dependency is a superkey.

A dependency $X \to Y$ with $Y \subseteq X$ is trivial and never breaks a normal form.

\begin{figure}[h]
  \centering
  \includegraphics[width=0.8\linewidth]{figure-1.png}
  \caption{Dependency diagram for the Enrollment relation.}
\end{figure}

Here course\_id $\to$ instructor breaks BCNF because course\_id alone is not
a key of Enrollment. To fix a violation $X \to Y$, split $R$ into one table
holding $X$ and $Y$ and another holding everything except $Y$. Every split is
lossless because the shared attributes $X$ are a key of the first piece.

% After the split
\begin{figure}[h]
  \centering
  \includegraphics[width=0.8\linewidth]{figure-2.png}
  \caption{Enrollment after decomposition into two tables.}
\end{figure}

Both Teaches(course\_id, instructor) and Enrollment(student\_id, course\_id, room)
are now in BCNF. The price is a join whenever we want a student's instructor.

\end{document}
`;

/** What the transcription and figure steps start from for the sample review note. */
export const REVIEW_SAMPLE = {
  texSource: REVIEW_TEX,
  /** The same source with the second figure left open: the "Processing failed" sample (7.5). */
  brokenTexSource: REVIEW_TEX.replace(/\\end\{figure\}\n\nBoth/, "\nBoth"),
  pageCount: 2,
  /** Lines the transcription was unsure about, found again by their text. */
  flags: [
    {
      sourceLine: String.raw`  X \to Y \iff \forall t_1, t_2 \in r :\; t_1[X] = t_2[X] \Rightarrow t_1[Y] = t_2[Y]`,
      message: "we were not sure about the subscript.",
      page: 1,
      region: { x: 0.1, y: 0.33, width: 0.8, height: 0.08 },
    },
    {
      sourceLine: String.raw`A dependency $X \to Y$ with $Y \subseteq X$ is trivial and never breaks a normal form.`,
      message: "a symbol could be ⊆ or ⊂.",
      page: 2,
      region: { x: 0.1, y: 0.2, width: 0.62, height: 0.07 },
    },
  ],
  figures: [
    {
      id: 9001,
      label: "Figure 1",
      imageUrl: FIGURE_1,
      altText:
        "Dependency diagram for the Enrollment relation: student ID and course ID together determine grade; course ID alone determines instructor.",
      status: "author_verified" as const,
      decorative: false,
    },
    {
      id: 9002,
      label: "Figure 2",
      imageUrl: FIGURE_2,
      altText: "Table showing the Enrollment relation split into two tables after decomposition.",
      status: "auto_draft" as const,
      decorative: false,
    },
  ],
  /** Extra checks in the accessibility report, after the standard four. */
  extraChecks: [{ label: "Reading order on page 2", result: "review" as const }],
};

type NoteInit = Partial<SeedNote> & Pick<SeedNote, "title" | "authorId" | "lectureDate" | "topicIds">;

let noteId = 0;
function n(courseId: number, init: NoteInit): SeedNote {
  const id = ++noteId;
  return {
    id,
    courseId,
    createdAt: `${init.lectureDate}T21:30:00Z`,
    sourceType: "image_pipeline",
    status: "published",
    visibility: "course",
    tags: [],
    formats: ["html", "pdf"],
    accessibilityScore: 0.94,
    ...init,
  };
}

/** CS 330: 24 published notes whose topics add up to the counts in the sidebar. */
const cs330: SeedNote[] = [
  n(1, {
    title: "Normalization: 1NF to BCNF", authorId: 2, lectureDate: "2026-11-18", createdAt: "2026-11-19T15:10:00Z",
    topicIds: [8], extraTopicNames: ["Functional dependencies"], tags: ["exam review", "worked examples"],
    accessibilityScore: 0.96, content: NORMALIZATION_CONTENT, texSource: NORMALIZATION_TEX, relatedIds: [2, 8, 3],
  }),
  n(1, {
    title: "Functional dependencies and closure", authorId: 3, lectureDate: "2026-11-16", createdAt: "2026-11-16T22:05:00Z",
    topicIds: [8], tags: ["worked examples"],
    headings: ["Armstrong's axioms", "Attribute closure", "Checking for BCNF violations"],
  }),
  n(1, {
    title: "ER diagrams and cardinality", authorId: 1, lectureDate: "2026-11-13", createdAt: "2026-11-14T16:20:00Z", publishedAt: "2026-11-18T19:40:00Z",
    topicIds: [2], tags: ["midterm"], sourceType: "typeset",
  }),
  n(1, {
    title: "Joins: inner, outer and self", authorId: 1, lectureDate: "2026-11-09", createdAt: "2026-11-10T20:00:00Z",
    topicIds: [5], tags: ["lab"], sourceType: "typeset", visibility: "public",
  }),
  n(1, { title: "GROUP BY and HAVING", authorId: 6, lectureDate: "2026-11-06", topicIds: [6], tags: ["lab"] }),
  n(1, { title: "Transactions and ACID", authorId: 5, lectureDate: "2026-11-04", topicIds: [9], tags: ["exam review"] }),
  n(1, { title: "B-tree indexes", authorId: 3, lectureDate: "2026-10-30", topicIds: [10] }),
  n(1, { title: "Third normal form: worked examples", authorId: 5, lectureDate: "2026-10-28", topicIds: [8], tags: ["worked examples", "exam review"] }),
  n(1, { title: "Hash indexes and when to use them", authorId: 4, lectureDate: "2026-10-27", topicIds: [10] }),
  n(1, { title: "Isolation levels and locking", authorId: 6, lectureDate: "2026-10-23", topicIds: [9] }),
  n(1, { title: "Deadlocks and recovery", authorId: 3, lectureDate: "2026-10-21", topicIds: [9] }),
  n(1, { title: "Documents and collections in MongoDB", authorId: 2, lectureDate: "2026-10-20", topicIds: [11], tags: ["lab"] }),
  n(1, { title: "Correlated subqueries", authorId: 1, lectureDate: "2026-10-16", topicIds: [7], sourceType: "typeset" }),
  n(1, { title: "Subqueries in WHERE and FROM", authorId: 5, lectureDate: "2026-10-14", topicIds: [7], tags: ["midterm"] }),
  n(1, { title: "Window functions and aggregates", authorId: 4, lectureDate: "2026-10-09", topicIds: [6] }),
  n(1, { title: "Natural joins and USING", authorId: 2, lectureDate: "2026-10-07", topicIds: [5] }),
  n(1, { title: "Join algorithms: nested loop, hash and merge", authorId: 3, lectureDate: "2026-10-02", topicIds: [5] }),
  n(1, { title: "Lossless decomposition", authorId: 5, lectureDate: "2026-09-30", topicIds: [8], tags: ["midterm"] }),
  n(1, { title: "Anomalies and why we normalize", authorId: 4, lectureDate: "2026-09-25", topicIds: [8] }),
  n(1, { title: "Keys: candidate, primary and foreign", authorId: 2, lectureDate: "2026-09-23", topicIds: [3], tags: ["midterm"] }),
  n(1, { title: "Relational algebra basics", authorId: 3, lectureDate: "2026-09-18", topicIds: [3] }),
  n(1, { title: "Weak entities and identifying relationships", authorId: 5, lectureDate: "2026-09-16", topicIds: [2] }),
  n(1, { title: "From ER diagram to tables", authorId: 4, lectureDate: "2026-09-11", topicIds: [2], tags: ["worked examples"] }),
  n(1, { title: "Entities, attributes and relationships", authorId: 3, lectureDate: "2026-09-09", topicIds: [2] }),
];

/** Passages from the middle of each note that full-text search finds (9.1 searches for "bcnf decomposition"). */
const BODIES: Record<string, string> = {
  "Normalization: 1NF to BCNF":
    "a relation is in BCNF when every determinant is a candidate key. The BCNF decomposition algorithm repeatedly splits on a violating dependency",
  "Functional dependencies and closure":
    "computing the attribute closure tells us whether a dependency violates BCNF, which is the first step of decomposition",
  "Third normal form: worked examples":
    "unlike BCNF decomposition, 3NF synthesis always preserves dependencies. Example 2 shows a schema where the two differ",
  "Lossless decomposition":
    "lossless join test, BCNF decomposition steps, and when to stop at 3NF",
  "Anomalies and why we normalize":
    "after a BCNF decomposition each fact is stored once, so the update, insert and delete anomalies disappear",
  "Keys: candidate, primary and foreign":
    "candidate keys decide whether a table is in BCNF, and the foreign keys left behind by a decomposition let us join the pieces again",
  "From ER diagram to tables":
    "tables derived from a clean ER diagram are usually already in BCNF, so no further decomposition is needed",
  "Joins: inner, outer and self":
    "after a BCNF decomposition, an inner join on the shared key puts the original relation back together",
  "Natural joins and USING":
    "the natural join of the pieces of a BCNF decomposition returns exactly the original rows, which is what lossless means in practice",
  "Relational algebra basics":
    "projection is how a decomposition is computed, and BCNF tells us which projections to take",
  "Documents and collections in MongoDB":
    "document stores skip BCNF decomposition on purpose and embed related data in one document",
};
for (const note of cs330) note.body = BODIES[note.title];

const AUTHORS = [2, 6, 3, 4, 5];

/** Fills a course with published notes: one per title, lecture dates stepping back two or three days. */
function series(courseId: number, startDate: string, rows: Array<[title: string, topicId: number]>): SeedNote[] {
  const day = new Date(`${startDate}T12:00:00Z`);
  return rows.map(([title, topic], i) => {
    const lectureDate = day.toISOString().slice(0, 10);
    day.setUTCDate(day.getUTCDate() - (i % 2 === 0 ? 2 : 3));
    return n(courseId, { title, authorId: AUTHORS[i % AUTHORS.length]!, lectureDate, topicIds: [topic] });
  });
}

const cs231: SeedNote[] = [
  n(2, { title: "Heaps and priority queues", authorId: 4, lectureDate: "2026-11-14", createdAt: "2026-11-17T18:00:00Z", topicIds: [14] }),
  ...series(2, "2026-11-12", [
    ["Shortest paths with Dijkstra", 17], ["Knapsack and subset sum", 18], ["Minimum spanning trees", 17], ["Longest common subsequence", 18],
    ["Topological sort", 17], ["Memoization versus tabulation", 18], ["Breadth-first and depth-first search", 17], ["Graph representations", 17],
    ["Radix and counting sort", 16], ["Quicksort and pivot choice", 16], ["Merge sort and the master theorem", 16], ["Lower bound for comparison sorts", 16],
    ["Insertion and selection sort", 16], ["Open addressing and probing", 15], ["Chaining and load factor", 15], ["Hash functions", 15],
    ["Hash tables in practice", 15], ["Tries", 14], ["B-trees", 14], ["Red-black trees", 14],
    ["AVL rotations", 14], ["Binary search tree deletion", 14], ["Binary search trees", 14], ["Tree traversals", 14],
    ["Binary trees and recursion", 14], ["Deques and circular buffers", 13], ["Queues with two stacks", 13], ["Stacks and expression evaluation", 13],
    ["Doubly linked lists", 13], ["Linked lists", 13], ["Dynamic arrays and amortized cost", 13], ["Array-based lists", 13],
    ["Recurrences", 12], ["Amortized analysis", 12], ["Best, worst and average case", 12], ["Big-O, big-Omega and big-Theta", 12],
    ["Counting operations", 12], ["Loop invariants", 12], ["Proof by induction for algorithms", 12], ["What makes an algorithm efficient", 12],
  ]),
];

const ma253: SeedNote[] = [
  n(3, { title: "Eigenvalues and diagonalization", authorId: 6, lectureDate: "2026-11-17", createdAt: "2026-11-18T09:15:00Z", topicIds: [23] }),
  ...series(3, "2026-11-12", [
    ["Characteristic polynomials", 23], ["Gram-Schmidt process", 24], ["Orthogonal projections", 24], ["Inner products and norms", 24],
    ["Cofactor expansion", 22], ["Determinants and row operations", 22], ["Change of basis", 21], ["Kernel and image", 21],
    ["Matrix of a linear map", 21], ["Linear maps", 21], ["Rank and nullity", 20], ["Basis and dimension", 20],
    ["Linear independence", 20], ["Subspaces and span", 20], ["Matrix inverses", 19], ["Gaussian elimination", 19],
    ["Systems of linear equations", 19],
  ]),
];

const ph141: SeedNote[] = series(4, "2026-11-05", [
  ["Torque and angular acceleration", 29], ["Rotational kinematics", 29], ["Collisions in one dimension", 28], ["Impulse and momentum", 28],
  ["Conservation of energy", 27], ["Work and kinetic energy", 27], ["Friction and inclined planes", 26], ["Newton's three laws", 26],
  ["Projectile motion", 25],
]);

/**
 * The signed-in student's own uploads (screen 8.1): 12 in total. Eight are
 * published to a course or to Colby, one is private, two wait for review and
 * one is still processing. Students often upload notes for the same lecture,
 * so some titles repeat a classmate's note on purpose.
 */
const MINE_PUBLISHED = new Set([
  "Binary search trees", "Hash functions", "Gaussian elimination", "Linear independence", "Projectile motion",
]);
for (const note of [...cs231, ...ma253, ...ph141]) {
  if (MINE_PUBLISHED.has(note.title)) {
    note.authorId = ME;
    note.sourceType = "typeset";
  }
}

const UPLOADED_TODAY = new Date(Date.now() - 4 * 60_000).toISOString();

const mine: SeedNote[] = [
  n(1, {
    title: "Normalization: 1NF to BCNF", authorId: ME, lectureDate: "2026-11-18", createdAt: "2026-11-19T15:10:00Z",
    status: "needs_review", topicIds: [8], extraTopicNames: ["Functional dependencies"], tags: ["exam review", "worked examples"],
    accessibilityScore: 0.96, content: NORMALIZATION_CONTENT, texSource: NORMALIZATION_TEX,
  }),
  n(3, { title: "Eigenvalues and diagonalization", authorId: ME, lectureDate: "2026-11-17", createdAt: "2026-11-18T08:30:00Z", status: "needs_review", topicIds: [23] }),
  n(2, { title: "Heaps and priority queues", authorId: ME, lectureDate: "2026-11-14", createdAt: UPLOADED_TODAY, status: "processing", topicIds: [14] }),
  n(3, {
    title: "Midterm formula sheet draft", authorId: ME, lectureDate: "2026-10-20", createdAt: "2026-10-21T17:45:00Z",
    sourceType: "typeset", visibility: "private", topicIds: [20], tags: ["exam review"],
  }),
];

export const notes: SeedNote[] = [...cs330, ...cs231, ...ma253, ...ph141, ...mine];

/** Ids of the sample notes the review and status screens (7.1 to 7.6) open by default. */
export const SAMPLE = {
  /** A classmate's published note (5.1). */
  readerNoteId: 1,
  /** One of the student's own published notes (5.3). */
  ownNoteId: 3,
  /** Waiting for the author's review (7.2 to 7.4). */
  reviewNoteId: mine[0]!.id,
  /** Still processing (7.1). */
  processingNoteId: mine[2]!.id,
};

/** Next free ids, used when the mock creates rows. */
export const nextIds = { note: noteId + 1, file: 1000 };
