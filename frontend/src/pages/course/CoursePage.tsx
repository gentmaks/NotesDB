import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { useCourse, useCourseNotes } from "../../api/hooks";
import type { CourseDetail, CourseNotesQuery, NoteFormat, NoteSort, NoteSummary, Topic } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Breadcrumb } from "../../components/Breadcrumb";
import { Button } from "../../components/Button";
import { Caret } from "../../components/Caret";
import { Chip } from "../../components/Chip";
import chip from "../../components/Chip.module.css";
import { Dropdown, MenuItem } from "../../components/Dropdown";
import { EmptyState } from "../../components/EmptyState";
import { Illus } from "../../components/Illus";
import { NoteList, NoteRow } from "../../components/NoteRow";
import { QueryBoundary } from "../../components/QueryBoundary";
import { dateShort, dotJoin, formatList, plural } from "../../lib/format";
import { statusLabel } from "../../lib/notes";
import s from "./CoursePage.module.css";

const PAGE_SIZE = 7;

const SORTS: Array<{ value: NoteSort; label: string }> = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "title", label: "Title A to Z" },
];
const FORMATS: Array<{ value: NoteFormat; label: string }> = [
  { value: "html", label: "Web page" },
  { value: "pdf", label: "PDF" },
  { value: "tex", label: "LaTeX source" },
];
const PERIODS = [
  { value: "7", label: "Past week" },
  { value: "30", label: "Past month" },
];

function daysAgo(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
}

/**
 * Figma 4.1 Course, 4.2 Course filtered, 4.3 Course with no notes.
 * Every filter lives in the URL (?topic=8&q=BCNF) so a filtered view can be shared.
 */
export function CoursePage() {
  const courseId = Number(useParams().courseId);
  const [params, setParams] = useSearchParams();
  const course = useCourse(courseId);

  const topicId = params.get("topic") ? Number(params.get("topic")) : undefined;
  const q = params.get("q") ?? "";
  const tag = params.get("tag") ?? undefined;
  const authorId = params.get("author") ? Number(params.get("author")) : undefined;
  const format = (params.get("format") as NoteFormat | null) ?? undefined;
  const period = params.get("date") ?? undefined;
  const sort = (params.get("sort") as NoteSort | null) ?? "newest";

  const filterKey = params.toString();
  const [limit, setLimit] = useState(PAGE_SIZE);
  useEffect(() => setLimit(PAGE_SIZE), [filterKey]);

  const query: CourseNotesQuery = {
    topicId,
    q: q || undefined,
    tag,
    authorId,
    format,
    since: period ? daysAgo(Number(period)) : undefined,
    sort,
    limit,
  };
  const notes = useCourseNotes(courseId, query);

  /** Sets or clears URL filters, keeping the others. */
  function setFilter(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === undefined || value === "") next.delete(key);
      else next.set(key, value);
    }
    setParams(next, { preventScrollReset: true });
  }

  return (
    <QueryBoundary queries={[course]} loadingLabel="Loading course">
      {() => {
        const data = course.data!;
        const topic = data.topics.find((candidate) => candidate.id === topicId);
        const author = data.authors.find((candidate) => candidate.id === authorId);
        const total = notes.data?.total ?? 0;
        const rows = notes.data?.items ?? [];
        const isEmptyCourse = data.noteCount === 0;

        const active: Array<{ key: string; label: string }> = [];
        if (topic) active.push({ key: "topic", label: `Topic: ${topic.name}` });
        if (q) active.push({ key: "q", label: `Search: ${q}` });
        if (tag) active.push({ key: "tag", label: `Tag: ${tag}` });
        if (author) active.push({ key: "author", label: `Author: ${author.name}` });
        if (format) active.push({ key: "format", label: `Format: ${FORMATS.find((f) => f.value === format)?.label ?? format}` });
        if (period) active.push({ key: "date", label: `Lecture date: ${PERIODS.find((p) => p.value === period)?.label ?? period}` });

        return (
          <div className={s.page}>
            <header className={s.header}>
              <div className={s.headText}>
                <Breadcrumb items={[{ label: "Courses", to: "/" }, { label: data.code }]} />
                <h1 className="heading h56">{data.code}</h1>
                <p className={s.title}>{data.title}</p>
                <p className={s.meta}>
                  {dotJoin([
                    data.professorName,
                    data.term,
                    data.noteCount !== null && plural(data.noteCount, "note"),
                    data.studentCount !== null && plural(data.studentCount, "student"),
                  ])}
                </p>
              </div>
              <div className={s.uploadWrap}>
                <Illus name="sticker/folder" width={76} rotate={-8} className={s.folder} />
                <Button variant="primary" to={`/upload?course=${data.id}`}>
                  Upload to this course
                </Button>
              </div>
            </header>

            <div className={s.body}>
              <TopicSidebar course={data} topicId={topicId} tag={tag} setFilter={setFilter} />

              <section className={s.notes} aria-labelledby="notes-heading">
                {isEmptyCourse ? (
                  <>
                    <h2 id="notes-heading" className="visually-hidden">
                      Notes
                    </h2>
                    <EmptyState
                      scene="scene/empty notes"
                      title={`No notes in ${data.code} yet`}
                      textWidth={520}
                      action={
                        <Button variant="primary" to={`/upload?course=${data.id}`}>
                          Upload a note
                        </Button>
                      }
                    >
                      Be the first to share your notes from lecture. Typeset files and photos of handwritten notes both work.
                    </EmptyState>
                  </>
                ) : (
                  <>
                    <div className={s.notesHead}>
                      <h2 id="notes-heading" className="heading h28">
                        {topic?.name ?? "All notes"}
                      </h2>
                      <p className={s.count} role="status">
                        {notes.isPending ? "" : q ? `${plural(total, "note")} ${total === 1 ? "matches" : "match"} "${q}"` : plural(total, "note")}
                      </p>
                    </div>

                    <div className={s.filters}>
                      <CourseSearch key={q} code={data.code} initial={q} onSearch={(value) => setFilter({ q: value })} />
                      <FilterMenu
                        label="Lecture date"
                        value={period}
                        options={PERIODS}
                        anyLabel="Any date"
                        onChange={(value) => setFilter({ date: value })}
                      />
                      <FilterMenu
                        label="Author"
                        value={authorId?.toString()}
                        options={data.authors.map((a) => ({ value: String(a.id), label: a.name }))}
                        anyLabel="Anyone"
                        onChange={(value) => setFilter({ author: value })}
                      />
                      <FilterMenu label="Format" value={format} options={FORMATS} anyLabel="Any format" onChange={(value) => setFilter({ format: value })} />
                      <Dropdown
                        label="Sort notes"
                        align="end"
                        trigger={(props) => (
                          <button {...props} className={chip.chip}>
                            Sort: {SORTS.find((option) => option.value === sort)?.label}
                            <Caret />
                          </button>
                        )}
                      >
                        {SORTS.map((option) => (
                          <MenuItem
                            key={option.value}
                            selected={option.value === sort}
                            onSelect={() => setFilter({ sort: option.value === "newest" ? undefined : option.value })}
                          >
                            {option.label}
                          </MenuItem>
                        ))}
                      </Dropdown>
                    </div>

                    {active.length > 0 && (
                      <div className={s.active}>
                        <span className={s.activeLabel}>Filters:</span>
                        {active.map((filter) => (
                          <Badge key={filter.key}>
                            {filter.label}
                            <button
                              type="button"
                              className={s.remove}
                              onClick={() => setFilter({ [filter.key]: undefined })}
                              aria-label={`Remove filter ${filter.label}`}
                            >
                              {"  ×"}
                            </button>
                          </Badge>
                        ))}
                        <Link to={`/courses/${data.id}`} className={s.clear} preventScrollReset>
                          Clear all
                        </Link>
                      </div>
                    )}

                    {rows.length > 0 ? (
                      <NoteList label={topic?.name ?? "All notes"}>
                        {rows.map((note) => (
                          <CourseNoteRow key={note.id} note={note} courseId={data.id} />
                        ))}
                      </NoteList>
                    ) : (
                      !notes.isPending && <p className={s.none}>No notes match these filters.</p>
                    )}

                    {total > rows.length && (
                      <div className={s.more}>
                        <p className={s.showing}>
                          Showing 1–{rows.length} of {total}
                        </p>
                        <Button onClick={() => setLimit((value) => value + PAGE_SIZE)}>Show more</Button>
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

function CourseNoteRow({ note, courseId }: { note: NoteSummary; courseId: number }) {
  const topic = note.topics[0];
  return (
    <NoteRow
      to={`/notes/${note.id}`}
      title={note.title}
      meta={dotJoin([note.authorName, note.lectureDate && `Lecture of ${dateShort(note.lectureDate)}`])}
      topic={
        topic && (
          <Link to={`/courses/${courseId}?topic=${topic.id}`} preventScrollReset>
            {topic.path.join(" › ")}
          </Link>
        )
      }
      status={<Badge>{statusLabel(note.status)}</Badge>}
      trailing={formatList(note.formats)}
    />
  );
}

/** The search box that stays inside this course. Submits on Enter; clearing it removes the filter. */
function CourseSearch({ code, initial, onSearch }: { code: string; initial: string; onSearch: (value: string) => void }) {
  const [value, setValue] = useState(initial);
  function submit(event: FormEvent) {
    event.preventDefault();
    onSearch(value.trim());
  }
  return (
    <form className={s.search} role="search" onSubmit={submit}>
      <input
        className={s.searchInput}
        type="search"
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          if (event.target.value === "" && initial !== "") onSearch("");
        }}
        placeholder={`Search in ${code}`}
        aria-label={`Search in ${code}`}
        autoComplete="off"
      />
    </form>
  );
}

interface FilterMenuProps {
  label: string;
  value: string | undefined;
  options: ReadonlyArray<{ value: string; label: string }>;
  anyLabel: string;
  onChange: (value: string | undefined) => void;
}

/** One of the "Lecture date ▾" chips: a menu with an "any" choice first. */
function FilterMenu({ label, value, options, anyLabel, onChange }: FilterMenuProps) {
  return (
    <Dropdown
      label={label}
      trigger={(props) => (
        <button {...props} className={`${chip.chip} ${value ? chip.selected : ""}`}>
          {label}
          <Caret />
        </button>
      )}
    >
      <MenuItem selected={value === undefined} onSelect={() => onChange(undefined)}>
        {anyLabel}
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={option.value} selected={option.value === value} onSelect={() => onChange(option.value)}>
          {option.label}
        </MenuItem>
      ))}
    </Dropdown>
  );
}

interface SidebarProps {
  course: CourseDetail;
  topicId: number | undefined;
  tag: string | undefined;
  setFilter: (changes: Record<string, string | undefined>) => void;
}

/** Topics are set by the professor; choosing one filters the list and includes its sub-topics. */
function TopicSidebar({ course, topicId, tag, setFilter }: SidebarProps) {
  const roots = course.topics.filter((topic) => topic.parentTopicId === null);
  const childrenOf = (parent: Topic) => course.topics.filter((topic) => topic.parentTopicId === parent.id);

  const item = (label: string, count: number | null, id: number | undefined, sub = false) => (
    <li key={id ?? "all"}>
      <button
        type="button"
        className={`${s.topic} ${sub ? s.sub : ""} ${topicId === id ? s.topicOn : ""}`}
        aria-current={topicId === id ? "true" : undefined}
        onClick={() => setFilter({ topic: id?.toString() })}
      >
        <span>{label}</span>
        {count !== null && <span className={s.topicCount}>{count}</span>}
      </button>
    </li>
  );

  return (
    <aside className={s.sidebar}>
      <nav aria-labelledby="topics-label">
        <h2 id="topics-label" className={s.label}>
          Topics
        </h2>
        <ul className={s.topics}>
          {item("All notes", course.noteCount, undefined)}
          {roots.flatMap((root) => [item(root.name, root.noteCount, root.id), ...childrenOf(root).map((child) => item(child.name, child.noteCount, child.id, true))])}
        </ul>
      </nav>
      {course.tags.length > 0 && (
        <div className={s.tagBlock}>
          <h2 className={s.label}>Tags</h2>
          <div className={s.tags}>
            {course.tags.map((name) => (
              <Chip key={name} selected={tag === name} onClick={() => setFilter({ tag: tag === name ? undefined : name })}>
                {name}
              </Chip>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}
