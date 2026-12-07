import { useCourse } from "../../api/hooks";
import type { Course, Topic, Visibility } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Caret } from "../../components/Caret";
import { ChoiceTiles } from "../../components/ChoiceTiles";
import { Dropdown, MenuItem } from "../../components/Dropdown";
import { DateField, SelectField, TextField } from "../../components/Field";
import s from "./Upload.module.css";
import type { UploadDetailsDraft } from "./UploadFlow";

export type DetailsErrors = Partial<Record<"courseId" | "title", string>>;

/** Required: course and title. Messages are plain words shown under the field. */
export function validateDetails(details: UploadDetailsDraft): DetailsErrors {
  const errors: DetailsErrors = {};
  if (details.courseId === null) errors.courseId = "Choose the course this note belongs to.";
  if (!details.title.trim()) errors.title = "Give your note a title.";
  return errors;
}

/** "exam review, worked examples" -> ["exam review", "worked examples"] */
export function parseTags(text: string): string[] {
  return [...new Set(text.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

interface DetailsFormProps {
  details: UploadDetailsDraft;
  onChange: (patch: Partial<UploadDetailsDraft>) => void;
  errors: DetailsErrors;
  /** Courses the person is in. */
  courses: Course[];
  /** The course cannot change once a note exists. */
  courseLocked?: boolean;
}

/** The fields of Figma 6.3, shared by "Describe your note" and "Edit details". */
export function DetailsForm({ details, onChange, errors, courses, courseLocked = false }: DetailsFormProps) {
  const course = courses.find((candidate) => candidate.id === details.courseId);
  const audience: Array<{ value: Visibility; title: string; description: string }> = [
    { value: "private", title: "Only me", description: "Private. Nobody else can find or open it." },
    {
      value: "course",
      title: `Everyone in ${course?.code ?? "the course"}`,
      description: "Students enrolled in the course and the professor.",
    },
    { value: "public", title: "Everyone at Colby", description: "Anyone signed in with a Colby account." },
  ];

  return (
    <>
      <div className={s.pair}>
        <SelectField
          label="Course"
          value={details.courseId}
          options={courses.map((option) => ({ value: option.id, label: `${option.code} · ${option.title}` }))}
          placeholder="Choose a course"
          disabled={courseLocked}
          error={errors.courseId}
          onChange={(courseId) => onChange(courseId === details.courseId ? {} : { courseId, topicIds: [] })}
        />
        <DateField label="Lecture date" value={details.lectureDate} onChange={(lectureDate) => onChange({ lectureDate })} />
      </div>

      <TextField
        label="Title"
        value={details.title}
        placeholder="Normalization: 1NF to BCNF"
        error={errors.title}
        maxLength={200}
        onChange={(event) => onChange({ title: event.target.value })}
      />

      <TopicPicker courseId={details.courseId} selected={details.topicIds} onChange={(topicIds) => onChange({ topicIds })} />

      <TextField
        label="Tags (optional)"
        value={details.tags}
        placeholder="exam review, worked examples"
        onChange={(event) => onChange({ tags: event.target.value })}
      />

      <ChoiceTiles
        legend="Who can see this note once it is published?"
        value={details.visibility}
        options={audience}
        onChange={(visibility) => onChange({ visibility })}
      />
    </>
  );
}

/** Topics are set by the professor; the author only picks from the course's list. */
function TopicPicker({ courseId, selected, onChange }: { courseId: number | null; selected: number[]; onChange: (ids: number[]) => void }) {
  const course = useCourse(courseId ?? 0, courseId !== null);
  const topics: Topic[] = course.data?.topics ?? [];
  const roots = topics.filter((topic) => topic.parentTopicId === null);
  const ordered = roots.flatMap((root) => [root, ...topics.filter((topic) => topic.parentTopicId === root.id)]);
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]);

  return (
    <div className={s.topicField}>
      <span className={s.fieldLabel} id="topics-label">
        Topics
      </span>
      <div className={s.topicBox} role="group" aria-labelledby="topics-label">
        {selected.map((id) => {
          const topic = topics.find((candidate) => candidate.id === id);
          if (!topic) return null;
          return (
            <Badge key={id}>
              {topic.name}
              <button type="button" className={s.topicRemove} onClick={() => toggle(id)} aria-label={`Remove topic ${topic.name}`}>
                {"  ×"}
              </button>
            </Badge>
          );
        })}
        <Dropdown
          label="Topics in this course"
          trigger={(props) => (
            <button {...props} className={s.topicTrigger} disabled={courseId === null || ordered.length === 0}>
              {courseId === null ? "Choose a course first" : ordered.length === 0 && !course.isPending ? "This course has no topics yet" : "Choose from this course's topics"}
              <Caret wide />
            </button>
          )}
        >
          {ordered.map((topic) => (
            <MenuItem key={topic.id} checked={selected.includes(topic.id)} onSelect={() => toggle(topic.id)}>
              <span className={topic.parentTopicId !== null ? s.subTopic : undefined}>{topic.name}</span>
            </MenuItem>
          ))}
        </Dropdown>
      </div>
      <p className={s.fieldHelp}>Topics are set by your professor. We will also suggest some after processing.</p>
    </div>
  );
}
