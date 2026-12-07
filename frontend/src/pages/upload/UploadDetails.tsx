import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router";
import { useCourses, useCreateNote } from "../../api/hooks";
import { Button } from "../../components/Button";
import { Illus } from "../../components/Illus";
import { QueryBoundary } from "../../components/QueryBoundary";
import { Stepper } from "../../components/Stepper";
import { DetailsForm, parseTags, validateDetails, type DetailsErrors } from "./DetailsForm";
import s from "./Upload.module.css";
import { UPLOAD_STEPS, useUploadFlow } from "./UploadFlow";

/** Figma 6.3 Upload, note details. Step 2 of 3. */
export function UploadDetails() {
  const flow = useUploadFlow();
  const courses = useCourses();
  const create = useCreateNote();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<DetailsErrors>({});
  const uploaded = flow.items.filter((item) => item.status === "uploaded" && item.staged);

  // Arriving here without files (a reload, a typed address) goes back to step 1.
  if (uploaded.length === 0 && !create.isSuccess) return <Navigate to="/upload" replace />;

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateDetails(flow.details);
    setErrors(found);
    if (Object.keys(found).length > 0 || flow.details.courseId === null) return;
    create.mutate(
      {
        courseId: flow.details.courseId,
        title: flow.details.title.trim(),
        lectureDate: flow.details.lectureDate || null,
        sourceType: flow.sourceType,
        topicIds: flow.details.topicIds,
        tags: parseTags(flow.details.tags),
        visibility: flow.details.visibility,
        fileIds: uploaded.map((item) => item.staged!.id),
      },
      {
        onSuccess: (note) => {
          navigate(`/notes/${note.id}/processing`, { replace: true });
          flow.reset();
        },
      },
    );
  }

  return (
    <QueryBoundary queries={[courses]} loadingLabel="Loading your courses">
      {() => (
        <div className={s.page}>
          <form className={s.column} onSubmit={submit} noValidate>
            <Stepper steps={UPLOAD_STEPS} current={1} label="Upload steps" />
            <h1 className="heading h40">
              <span className={s.titleText}>
                Describe your note
                <Illus name="sticker/pencil" width={54} rotate={10} className={s.pencil} />
              </span>
            </h1>

            <DetailsForm
              details={flow.details}
              errors={errors}
              courses={courses.data!}
              onChange={(patch) => {
                flow.setDetails(patch);
                if (patch.title !== undefined || patch.courseId !== undefined) setErrors({});
              }}
            />

            {create.isError && (
              <p className={s.formError} role="alert">
                Your note could not be uploaded. Your files and details are still here. Try again.
              </p>
            )}

            <div className={s.footer}>
              <Button onClick={() => navigate("/upload")}>Back</Button>
              <Button variant="primary" type="submit" disabled={create.isPending}>
                Upload and process
              </Button>
            </div>
          </form>
        </div>
      )}
    </QueryBoundary>
  );
}
