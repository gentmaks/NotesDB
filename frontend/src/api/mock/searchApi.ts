import type { SearchApi } from "../client";
import type { ExcerptPart, Facet, NoteFormat, SearchHit, SearchQuery, SearchResults, SourceType } from "../types";
import { call, courseById, enrolledIds, readableNotes, toSummary, topicById, userById } from "./db";
import type { SeedNote } from "./seed";

const FORMAT_LABELS: Array<[NoteFormat, string]> = [
  ["html", "Web page"],
  ["pdf", "PDF"],
  ["tex", "LaTeX source"],
];
const SOURCE_LABELS: Array<[SourceType, string]> = [
  ["typeset", "Typeset"],
  ["image_pipeline", "Handwritten, transcribed"],
];

const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

function topicNames(note: SeedNote): string[] {
  return [...note.topicIds.map((id) => topicById.get(id)?.name).filter((name): name is string => !!name), ...(note.extraTopicNames ?? [])];
}

/** Every sample note can be read as a web page and a PDF; typeset uploads also keep their LaTeX source. */
function formatsOf(note: SeedNote): NoteFormat[] {
  return note.sourceType === "typeset" || note.texSource ? ["html", "pdf", "tex"] : note.formats;
}

function bodyOf(note: SeedNote): string {
  if (note.body) return note.body;
  return (note.content ?? []).map((block) => (block.type === "paragraph" || block.type === "heading" ? block.text : "")).join(" ");
}

interface Indexed {
  note: SeedNote;
  title: string[];
  other: string[];
  topics: string[];
}

function index(note: SeedNote): Indexed {
  const course = courseById.get(note.courseId);
  const topics = topicNames(note);
  return {
    note,
    title: words(note.title),
    other: words([bodyOf(note), userById.get(note.authorId)?.name ?? "", note.tags.join(" "), topics.join(" "), course?.code ?? "", course?.title ?? ""].join(" ")),
    topics,
  };
}

const hasWord = (list: string[], token: string) => list.some((word) => word === token || (token.length >= 3 && word.startsWith(token)));

function score(entry: Indexed, tokens: string[]): number {
  let total = 0;
  for (const token of tokens) {
    const inTitle = hasWord(entry.title, token);
    if (!inTitle && !hasWord(entry.other, token)) return 0;
    total += inTitle ? 3 : 1;
  }
  return tokens.length === 0 ? 1 : total;
}

/** The passage around the first match, with the matching words marked. */
function excerpt(note: SeedNote, tokens: string[]): ExcerptPart[] {
  const body = bodyOf(note);
  if (!body || tokens.length === 0) return [];
  const sentences = body.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [body];
  const first = sentences.findIndex((sentence) => tokens.some((token) => hasWord(words(sentence), token)));
  if (first === -1) return [];
  const passage = `… ${sentences.slice(first, first + 2).join("").trim().replace(/[.!?]+$/, "")} …`;
  return passage
    .split(/([A-Za-z0-9]+)/)
    .filter(Boolean)
    .map((text) => ({ text, match: tokens.some((token) => hasWord(words(text), token)) }))
    .reduce<ExcerptPart[]>((parts, part) => {
      const last = parts[parts.length - 1];
      if (last && last.match === part.match) last.text += part.text;
      else parts.push({ ...part });
      return parts;
    }, []);
}

function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length]!;
}

/** "bcnf decompostion" -> "bcnf decomposition", when a near spelling exists in the notes. */
function suggest(entries: Indexed[], tokens: string[]): string | null {
  const vocabulary = new Set(entries.flatMap((entry) => [...entry.title, ...entry.other]).filter((word) => word.length >= 4));
  let changed = false;
  const fixed = tokens.map((token) => {
    if (vocabulary.has(token) || token.length < 4) return token;
    let best: string | null = null;
    let bestDistance = 3;
    for (const word of vocabulary) {
      if (Math.abs(word.length - token.length) > 2) continue;
      const d = distance(token, word);
      if (d < bestDistance) [best, bestDistance] = [word, d];
    }
    if (best) changed = true;
    return best ?? token;
  });
  if (!changed || !entries.some((entry) => score(entry, fixed) > 0)) return null;
  return fixed.join(" ");
}

type FilterName = "course" | "topic" | "format" | "source" | "date";

function passes(entry: Indexed, query: SearchQuery, skip?: FilterName): boolean {
  const { note } = entry;
  if (skip !== "course" && query.courseIds?.length && !query.courseIds.includes(note.courseId)) return false;
  if (skip !== "topic" && query.topics?.length && !query.topics.some((name) => entry.topics.includes(name))) return false;
  if (skip !== "format" && query.formats?.length && !query.formats.some((format) => formatsOf(note).includes(format))) return false;
  if (skip !== "source" && query.sources?.length && !query.sources.includes(note.sourceType)) return false;
  if (skip !== "date") {
    if (query.from && note.lectureDate < query.from) return false;
    if (query.to && note.lectureDate > query.to) return false;
  }
  return true;
}

export const searchApi: SearchApi = {
  searchNotes: (query) =>
    call((): SearchResults => {
      const tokens = words(query.q);
      const entries = readableNotes()
        .filter((note) => note.status === "published" && (query.publicOnly ? note.visibility === "public" : true))
        .map(index);
      const matching = entries.map((entry) => ({ entry, score: score(entry, tokens) })).filter((row) => row.score > 0);

      const sort = query.sort ?? "relevance";
      const hits = matching
        .filter((row) => passes(row.entry, query))
        .sort((a, b) => {
          const byDate = b.entry.note.lectureDate.localeCompare(a.entry.note.lectureDate);
          if (sort === "newest") return byDate;
          if (sort === "oldest") return -byDate;
          return b.score - a.score || byDate;
        });

      /** Counts for one filter group: what each choice would give with the other filters as they are. */
      const count = (group: FilterName, test: (entry: Indexed) => boolean) =>
        matching.filter((row) => passes(row.entry, query, group) && test(row.entry)).length;

      const courseIds = [...new Set([...enrolledIds(), ...matching.map((row) => row.entry.note.courseId)])];
      const topicCounts = new Map<string, number>();
      for (const row of matching) {
        if (!passes(row.entry, query, "topic")) continue;
        for (const name of row.entry.topics) topicCounts.set(name, (topicCounts.get(name) ?? 0) + 1);
      }
      // With nothing found, the commonest topics stay listed (at 0) so the filter column keeps its shape.
      if (topicCounts.size === 0) {
        const common = new Map<string, number>();
        for (const entry of entries) if (passes(entry, query, "topic")) for (const name of entry.topics) common.set(name, (common.get(name) ?? 0) + 1);
        for (const [name] of [...common].sort((a, b) => b[1] - a[1]).slice(0, 3)) topicCounts.set(name, 0);
      }
      for (const name of query.topics ?? []) if (!topicCounts.has(name)) topicCounts.set(name, 0);
      const topics: Facet[] = [...topicCounts]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .filter(([name], position) => position < 5 || query.topics?.includes(name))
        .map(([name, total]) => ({ value: name, label: name, count: total }));

      const total = hits.length;
      const items: SearchHit[] = hits.slice(0, query.limit ?? total).map((row) => ({ note: toSummary(row.entry.note), excerpt: excerpt(row.entry.note, tokens) }));

      return {
        items,
        total,
        facets: {
          courses: courseIds
            .map((id) => courseById.get(id))
            .filter((course) => course !== undefined)
            .map((course) => ({ value: String(course.id), label: course.code, count: count("course", (entry) => entry.note.courseId === course.id) })),
          topics,
          formats: FORMAT_LABELS.map(([value, label]) => ({ value, label, count: count("format", (entry) => formatsOf(entry.note).includes(value)) })),
          sources: SOURCE_LABELS.map(([value, label]) => ({ value, label, count: count("source", (entry) => entry.note.sourceType === value) })),
        },
        suggestion: total === 0 && tokens.length > 0 ? suggest(entries.filter((entry) => passes(entry, query)), tokens) : null,
      };
    }),
};
