import { Navigate, useParams } from "react-router";
import { useNote } from "../../api/hooks";
import { Button } from "../../components/Button";
import { MessagePage, sceneArt } from "../../components/MessagePage";
import { QueryBoundary } from "../../components/QueryBoundary";

const FORMAT_WORDS = { html: "a web page", pdf: "a PDF", tex: "LaTeX source" } as const;

/** Figma 7.6 Published. Private notes read "Your note is saved" instead. */
export function Published() {
  const noteId = Number(useParams().noteId);
  const note = useNote(noteId);
  return (
    <QueryBoundary queries={[note]} loadingLabel="Loading your note">
      {() => {
        const data = note.data!;
        if (data.status !== "published" || !data.isOwn) return <Navigate to={`/notes/${noteId}`} replace />;
        const isPrivate = data.visibility === "private";
        const audience = data.visibility === "public" ? "everyone at Colby" : `everyone in ${data.courseCode ?? "your course"}`;
        const formats = data.formats
          .filter((format) => format !== "tex")
          .map((format) => FORMAT_WORDS[format])
          .join(" and ");
        return (
          <MessagePage
            title={isPrivate ? "Your note is saved" : "Your note is published"}
            art={sceneArt("scene/published")}
            live
            actions={
              <>
                <Button variant="primary" to={`/notes/${noteId}`}>
                  View note
                </Button>
                <Button to="/upload">Upload another</Button>
              </>
            }
          >
            "{data.title}" is {isPrivate ? "saved and visible only to you" : `now visible to ${audience}`}
            {formats ? `, as ${formats}` : ""}.
          </MessagePage>
        );
      }}
    </QueryBoundary>
  );
}
