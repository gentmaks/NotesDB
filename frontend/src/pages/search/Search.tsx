import { useId } from "react";
import { Link, useSearchParams } from "react-router";
import { useSearch } from "../../api/hooks";
import type { Facet, NoteFormat, SearchHit, SearchQuery, SearchResults, SearchSort, SourceType } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Caret } from "../../components/Caret";
import { Chip } from "../../components/Chip";
import chip from "../../components/Chip.module.css";
import { Dropdown, MenuItem } from "../../components/Dropdown";
import { DateField } from "../../components/Field";
import { Illus } from "../../components/Illus";
import { QueryBoundary } from "../../components/QueryBoundary";
import { dateShort, dotJoin } from "../../lib/format";
import s from "./Search.module.css";

const PAGE_SIZE = 4;

const SORTS: Array<{ value: SearchSort; label: string }> = [
  { value: "relevance", label: "Best match" },
  { value: "newest", label: "Newest lecture" },
  { value: "oldest", label: "Oldest lecture" },
];

/** The filter groups that are lists of checkboxes, and their address-bar names. */
const GROUPS = [
  { param: "course", title: "Course", facet: "courses" },
  { param: "topic", title: "Topic", facet: "topics" },
  { param: "format", title: "Format", facet: "formats" },
  { param: "source", title: "Source", facet: "sources" },
] as const;

/**
 * Figma 9.1 Search results and 9.2 Search, no results. Everything the person
 * chose lives in the address, so a search can be bookmarked and shared, and
 * the Back button undoes one filter at a time.
 */
export function Search() {
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const sort = (SORTS.find((option) => option.value === params.get("sort"))?.value ?? "relevance") as SearchSort;
  const shown = Math.max(PAGE_SIZE, Number(params.get("show")) || PAGE_SIZE);
  const publicOnly = params.get("scope") === "public";

  const query: SearchQuery = {
    q,
    courseIds: params.getAll("course").map(Number).filter(Number.isFinite),
    topics: params.getAll("topic"),
    formats: params.getAll("format") as NoteFormat[],
    sources: params.getAll("source") as SourceType[],
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
    publicOnly,
    sort,
    limit: shown,
  };
  const search = useSearch(query);

  /** Changes the address; any change starts the list from the top again. */
  function update(change: (next: URLSearchParams) => void, keepShown = false) {
    const next = new URLSearchParams(params);
    if (!keepShown) next.delete("show");
    change(next);
    setParams(next, { preventScrollReset: true });
  }

  function toggle(param: string, value: string) {
    update((next) => {
      const values = next.getAll(param);
      next.delete(param);
      for (const other of values) if (other !== value) next.append(param, other);
      if (!values.includes(value)) next.append(param, value);
    });
  }

  const setOne = (param: string, value: string | undefined) => update((next) => (value ? next.set(param, value) : next.delete(param)));

  const clearFilters = () =>
    update((next) => {
      for (const group of GROUPS) next.delete(group.param);
      next.delete("from");
      next.delete("to");
    });

  return (
    <QueryBoundary queries={[search]} loadingLabel="Searching">
      {() => {
        const data = search.data!;
        const label = (facet: (typeof GROUPS)[number]["facet"], value: string) => data.facets[facet].find((option) => option.value === value)?.label ?? value;
        const active = [
          ...GROUPS.flatMap((group) => params.getAll(group.param).map((value) => ({ key: `${group.param}:${value}`, text: `${group.title}: ${label(group.facet, value)}`, remove: () => toggle(group.param, value) }))),
          ...(query.from ? [{ key: "from", text: `From ${dateShort(query.from)}`, remove: () => setOne("from", undefined) }] : []),
          ...(query.to ? [{ key: "to", text: `To ${dateShort(query.to)}`, remove: () => setOne("to", undefined) }] : []),
        ];
        const courseFilter = params.getAll("course").map((value) => label("courses", value));

        return (
          <div className={s.page}>
            <aside className={s.filters} aria-label="Filters">
              <h2 className={s.filtersTitle}>Filters</h2>
              {GROUPS.map((group) => (
                <FacetGroup
                  key={group.param}
                  title={group.title}
                  options={data.facets[group.facet]}
                  selected={params.getAll(group.param)}
                  onToggle={(value) => toggle(group.param, value)}
                />
              ))}
              <div className={`${s.group} ${s.groupLast}`}>
                <h3 className={s.groupTitle}>Lecture date</h3>
                <DateField label="From" value={query.from ?? ""} max={query.to} placeholder="Any date" onChange={(value) => setOne("from", value || undefined)} />
                <DateField label="To" value={query.to ?? ""} min={query.from} placeholder="Any date" onChange={(value) => setOne("to", value || undefined)} />
              </div>
            </aside>

            <section className={s.results} aria-labelledby="results-title">
              <div className={s.head}>
                <h1 className="heading h28" id="results-title" role="status">
                  {heading(data, q, publicOnly)}
                </h1>
                <Dropdown
                  label="Sort results"
                  align="end"
                  trigger={(props) => (
                    <button {...props} className={chip.chip}>
                      Sort: {SORTS.find((option) => option.value === sort)?.label}
                      <Caret />
                    </button>
                  )}
                >
                  {SORTS.map((option) => (
                    <MenuItem key={option.value} selected={option.value === sort} onSelect={() => setOne("sort", option.value === "relevance" ? undefined : option.value)}>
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
                      {filter.text}
                      <button type="button" className={s.remove} onClick={filter.remove} aria-label={`Remove filter ${filter.text}`}>
                        {"  ×"}
                      </button>
                    </Badge>
                  ))}
                  <button type="button" className={s.clear} onClick={clearFilters}>
                    Clear all
                  </button>
                </div>
              )}

              {data.total > 0 ? (
                <>
                  <ol className={s.list}>
                    {data.items.map((hit) => (
                      <Result key={hit.note.id} hit={hit} />
                    ))}
                  </ol>
                  <div className={s.more}>
                    <span className={s.showing}>
                      Showing 1–{data.items.length} of {data.total}
                    </span>
                    {data.items.length < data.total && (
                      <Button onClick={() => update((next) => next.set("show", String(shown + PAGE_SIZE)), true)}>Show more</Button>
                    )}
                  </div>
                </>
              ) : (
                <div className={s.empty}>
                  {data.suggestion && (
                    <Link to={`/search?${withQuery(params, data.suggestion)}`} className={`heading h20 ${s.suggestion}`}>
                      Did you mean "{data.suggestion}"?
                    </Link>
                  )}
                  <div className={s.tips}>
                    <p>Things to try:</p>
                    <ul>
                      <li>Check the spelling</li>
                      <li>Use fewer or more general words</li>
                      {courseFilter.length > 0 ? (
                        <li>Remove the {courseFilter.join(" and ")} filter to search all your courses</li>
                      ) : (
                        active.length > 0 && <li>Remove a filter to see more notes</li>
                      )}
                    </ul>
                  </div>
                  {active.length > 0 && <Button onClick={clearFilters}>{courseFilter.length > 0 ? "Search all your courses" : "Clear the filters"}</Button>}
                  <Illus name="scene/no results" width={250} height={187.5} className={s.scene} />
                </div>
              )}
            </section>
          </div>
        );
      }}
    </QueryBoundary>
  );
}

function heading(data: SearchResults, q: string, publicOnly: boolean): string {
  const noun = `${publicOnly ? "public " : ""}${data.total === 1 ? "note" : "notes"}`;
  if (!q) return data.total === 0 ? `No ${noun} yet` : `${data.total} ${noun}`;
  if (data.total === 0) return `No ${noun} match "${q}"`;
  return `${data.total} ${noun} ${data.total === 1 ? "matches" : "match"} "${q}"`;
}

function withQuery(params: URLSearchParams, q: string): string {
  const next = new URLSearchParams(params);
  next.set("q", q);
  next.delete("show");
  return next.toString();
}

interface FacetGroupProps {
  title: string;
  options: Facet[];
  selected: string[];
  onToggle: (value: string) => void;
}

function FacetGroup({ title, options, selected, onToggle }: FacetGroupProps) {
  const id = useId();
  if (options.length === 0) return null;
  return (
    <div className={s.group} role="group" aria-labelledby={id}>
      <h3 className={s.groupTitle} id={id}>
        {title}
      </h3>
      {options.map((option) => {
        const checked = selected.includes(option.value);
        return (
          <label key={option.value} className={s.option}>
            <input type="checkbox" className={s.checkbox} checked={checked} onChange={() => onToggle(option.value)} />
            <span className={s.box} aria-hidden="true" />
            <span className={s.optionLabel}>{option.label}</span>
            <span className={s.optionCount}>
              {option.count}
              <span className="visually-hidden"> notes</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

function Result({ hit }: { hit: SearchHit }) {
  const { note, excerpt } = hit;
  return (
    <li className={s.result}>
      <Link to={`/notes/${note.id}`} className={`heading h20 ${s.resultTitle}`}>
        {note.title}
      </Link>
      <p className={s.resultMeta}>{dotJoin([note.courseCode, note.authorName, note.lectureDate && `Lecture of ${dateShort(note.lectureDate)}`])}</p>
      {excerpt.length > 0 && (
        <p className={s.excerpt}>{excerpt.map((part, index) => (part.match ? <strong key={index}>{part.text}</strong> : part.text))}</p>
      )}
      {(note.topics.length > 0 || note.tags.length > 0) && (
        <div className={s.chips}>
          {note.topics.map((topic) => (
            <Chip key={`topic-${topic.id}`} to={topic.id > 0 ? `/courses/${note.courseId}?topic=${topic.id}` : undefined}>
              {topic.name}
            </Chip>
          ))}
          {note.tags.map((tag) => (
            <Chip key={`tag-${tag}`} to={`/courses/${note.courseId}?tag=${encodeURIComponent(tag)}`}>
              {tag}
            </Chip>
          ))}
        </div>
      )}
    </li>
  );
}
