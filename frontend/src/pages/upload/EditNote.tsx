import { useState, type FormEvent } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useCourses, useNote, useUpdateNote } from "../../api/hooks";
import type { NoteDetail } from "../../api/types";
import { Breadcrumb } from "../../components/Breadcrumb";
import { Button } from "../../components/Button";
import { QueryBoundary } from "../../components/QueryBoundary";
import { DetailsForm, parseTags, validateDetails, type DetailsErrors } from "./DetailsForm";
import s from "./Upload.module.css";
import type { UploadDetailsDraft } from "./UploadFlow";

/** "Edit details" from the author bar (5.3): the fields of 6.3 for a note that already exists. */
export function EditNote() {
  const noteId = Number(useParams().noteId);
  const note = useNote(noteId);
  const courses = useCourses();
  return (
    <QueryBoundary queries={[note, courses]} loadingLabel="Loading note">
      {() => (note.data!.isOwn ? <EditForm note={note.data!} /> : <Navigate to={`/notes/${noteId}`} replace />)}
    </QueryBoundary>
  );
}

function EditForm({ note }: { note: NoteDetail }) {
  const courses = useCourses();
  const update = useUpdateNote(note.id);
  const navigate = useNavigate();
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [details, setDetails] = useState<UploadDetailsDraft>({
    courseId: note.courseId,
    title: note.title,
    lectureDate: note.lectureDate ?? "",
    topicIds: note.topics.filter((topic) => topic.id > 0).map((topic) => topic.id),
    tags: note.tags.join(", "),
    visibility: note.visibility,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateDetails(details);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    update.mutate(
      {
        title: details.title.trim(),
        lectureDate: details.lectureDate || null,
        topicIds: details.topicIds,
        tags: parseTags(details.tags),
        visibility: details.visibility,
      },
      { onSuccess: () => navigate(`/notes/${note.id}`, { state: { toast: "Details saved." } }) },
    );
  }

  return (
    <div className={s.page}>
      <form className={s.column} onSubmit={submit} noValidate>
        <Breadcrumb items={[{ label: "My notes", to: "/my-notes" }, { label: note.title, to: `/notes/${note.id}` }, { label: "Edit details" }]} />
        <h1 className="heading h40">Edit details</h1>
        <DetailsForm
          details={details}
          errors={errors}
          courses={courses.data ?? []}
          courseLocked
          onChange={(patch) => {
            setDetails((current) => ({ ...current, ...patch }));
            setErrors({});
          }}
        />
        {update.isError && (
          <p className={s.formError} role="alert">
            Your changes could not be saved. Try again.
          </p>
        )}
        <div className={s.footer}>
          <Button to={`/notes/${note.id}`}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={update.isPending}>
            Save changes
          </Button>
        </div>
      </form>
    </div>
  );
}
