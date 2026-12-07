import { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { useCourse, usePublishNote } from "../../api/hooks";
import type { ReviewDraft, ReviewTopic, Visibility } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { ChoiceTiles } from "../../components/ChoiceTiles";
import { Dropdown, MenuItem } from "../../components/Dropdown";
import { Illus } from "../../components/Illus";
import u from "../upload/Upload.module.css";
import s from "./Review.module.css";
import { neighbours, ReviewBoundary, ReviewHeader, ReviewStepper, SAVED_FOR_LATER } from "./ReviewShared";

/** Figma 7.4 Review, publish: the last step for handwritten and typeset notes alike. */
export function ReviewPublish() {
  return <ReviewBoundary>{(draft) => <Publish draft={draft} />}</ReviewBoundary>;
}

const RESULT_WORD = { passed: "Passed", review: "Review", failed: "Failed" } as const;

function Publish({ draft }: { draft: ReviewDraft }) {
  const { note, accessibility } = draft;
  const navigate = useNavigate();
  const publish = usePublishNote(note.id);
  const course = useCourse(note.courseId);
  const [topics, setTopics] = useState<ReviewTopic[]>(draft.topics);
  const [visibility, setVisibility] = useState<Visibility>(note.visibility);
  const { previous } = neighbours(draft, "publish");
  const code = note.courseCode ?? "the course";

  if (note.status !== "needs_review") return <Navigate to={`/notes/${note.id}/processing`} replace />;

  const figuresOpen = draft.figures.some((figure) => !figure.decorative && figure.status !== "author_verified");
  const available = (course.data?.topics ?? []).filter((topic) => !topics.some((chosen) => chosen.id === topic.id));

  return (
    <div className={s.page}>
      <ReviewHeader note={note} />
      <ReviewStepper draft={draft} current="publish" />

      <div className={s.publish}>
        <div className={s.publishMain}>
          <section className={s.topics} aria-labelledby="topics-title">
            <h2 className={s.paneTitle} id="topics-title">
              Topics
            </h2>
            <p className={s.help}>We suggested these from your course's topic list. Remove any that do not fit.</p>
            <div className={s.chips}>
              {topics.map((topic) => (
                <Chip key={topic.id} className={s.topicChip}>
                  {topic.name}
                  <button
                    type="button"
                    className={s.chipRemove}
                    aria-label={`Remove topic ${topic.name}`}
                    onClick={() => setTopics((list) => list.filter((other) => other.id !== topic.id))}
                  >
                    {"  ×"}
                  </button>
                  {topic.suggested && <span className={s.chipNote}>{"  suggested"}</span>}
                </Chip>
              ))}
              <Dropdown
                label="Topics in this course"
                trigger={(props) => (
                  <button {...props} className={s.addTopic} disabled={available.length === 0}>
                    + Add topic
                  </button>
                )}
              >
                {available.map((topic) => (
                  <MenuItem
                    key={topic.id}
                    onSelect={() => setTopics((list) => [...list, { id: topic.id, name: topic.name, path: [topic.name], suggested: false }])}
                  >
                    <span className={topic.parentTopicId !== null ? u.subTopic : undefined}>{topic.name}</span>
                  </MenuItem>
                ))}
              </Dropdown>
            </div>
          </section>

          <ChoiceTiles
            legend="Who can see it"
            legendStyle="section"
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: "private", title: "Only me", description: "Private. Nobody else can find or open it." },
              { value: "course", title: `Everyone in ${code}`, description: "Students enrolled in the course and the professor." },
              { value: "public", title: "Everyone at Colby", description: "Anyone signed in with a Colby account." },
            ]}
          />
        </div>

        <section className={s.report} aria-labelledby="report-title">
          <h2 className={s.paneTitle} id="report-title">
            Accessibility check
          </h2>
          <p className={`heading ${s.score}`}>{Math.round(accessibility.score * 100)}%</p>
          <p className={s.reportSummary}>{accessibility.summary}</p>
          <ul className={s.checks}>
            {accessibility.checks.map((check) => (
              <li key={check.label}>
                <span>{check.label}</span>
                <Badge tone={check.result === "passed" ? "default" : check.result === "review" ? "gold" : "navy"}>{RESULT_WORD[check.result]}</Badge>
              </li>
            ))}
          </ul>
          <Illus name="sticker/medal" width={58} rotate={-10} className={s.medal} />
        </section>
      </div>

      <p className={s.note}>
        {visibility === "private"
          ? "Saving keeps the note private. You can share it with your course at any time."
          : "Publishing makes the note visible straight away. You can change visibility or unpublish at any time."}
      </p>

      {(publish.isError || figuresOpen || !accessibility.passed) && (
        <p className={u.formError} role="alert">
          {publish.isError
            ? "The note could not be published. Nothing was changed. Try again."
            : figuresOpen
              ? "Check every figure's alt text before publishing."
              : "The accessibility check did not pass, so this note cannot be published yet."}
        </p>
      )}

      <div className={u.footer}>
        <Button onClick={() => navigate(previous ?? "/my-notes")}>Back</Button>
        <div className={s.footerGroup}>
          <Button to="/my-notes" state={SAVED_FOR_LATER}>
            Save and finish later
          </Button>
          <Button
            variant="primary"
            disabled={publish.isPending || figuresOpen || !accessibility.passed}
            onClick={() =>
              publish.mutate(
                { topicIds: topics.map((topic) => topic.id), visibility },
                { onSuccess: () => navigate(`/notes/${note.id}/published`, { replace: true }) },
              )
            }
          >
            {visibility === "private" ? "Save note" : "Publish note"}
          </Button>
        </div>
      </div>
    </div>
  );
}
