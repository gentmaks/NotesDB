import { useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router";
import type { SourceType } from "../../api/types";
import { Badge } from "../../components/Badge";
import { Button } from "../../components/Button";
import { ChoiceTiles } from "../../components/ChoiceTiles";
import { Illus } from "../../components/Illus";
import { Stepper } from "../../components/Stepper";
import { dotJoin, plural } from "../../lib/format";
import { acceptAttribute, extensionOf, fileSize } from "../../lib/uploadRules";
import s from "./Upload.module.css";
import { UPLOAD_STEPS, useUploadFlow, type UploadItem } from "./UploadFlow";

const TYPES: Array<{ value: SourceType; title: string; description: string }> = [
  {
    value: "image_pipeline",
    title: "Photos of handwritten notes",
    description: "JPG, PNG or HEIC. We transcribe them to LaTeX and you review before publishing.",
  },
  { value: "typeset", title: "Typeset file", description: ".tex or .pdf. Published after an automatic accessibility check." },
];

/** Figma 6.1 Upload, choose files and 6.2 Upload, files added. Step 1 of 3. */
export function UploadFiles() {
  const flow = useUploadFlow();
  const navigate = useNavigate();
  const picker = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const photos = flow.sourceType === "image_pipeline";
  const hasFiles = flow.items.length > 0;
  const uploaded = flow.items.filter((item) => item.status === "uploaded").length;
  const uploading = flow.items.some((item) => item.status === "uploading");

  function onDrop(event: DragEvent) {
    event.preventDefault();
    setOver(false);
    if (event.dataTransfer.files.length > 0) flow.addFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <div className={s.page}>
      <div className={s.column}>
        <Stepper steps={UPLOAD_STEPS} current={0} label="Upload steps" />
        <h1 className="heading h40">
          <span className={s.titleText}>
            Upload a note
            {hasFiles && <Illus name="sticker/snap" width={56} rotate={-8} className={s.snap} />}
          </span>
        </h1>

        <ChoiceTiles ariaLabel="What are you uploading?" direction="row" value={flow.sourceType} options={TYPES} onChange={flow.setSourceType} />

        <div
          className={`${s.drop} ${hasFiles ? s.dropCompact : ""} ${over ? s.dropOver : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <svg className={s.dropOutline} aria-hidden="true">
            <rect />
          </svg>
          {!hasFiles && <Illus name="sticker/upload" width={60} rotate={-10} className={s.dropSticker} />}
          <p className="heading h20">{hasFiles ? (photos ? "Add more pages" : "Choose a different file") : photos ? "Drag your photos here" : "Drag your file here"}</p>
          <p className={s.dropHint}>
            {photos ? "or choose files from your computer · up to 10 files, 25 MB each" : "or choose a file from your computer · .tex or .pdf, up to 25 MB"}
          </p>
          <Button onClick={() => picker.current?.click()}>{photos ? "Choose files" : "Choose file"}</Button>
          <input
            ref={picker}
            type="file"
            className="visually-hidden"
            tabIndex={-1}
            multiple={photos}
            accept={acceptAttribute(flow.sourceType)}
            onChange={(event) => {
              if (event.target.files) flow.addFiles(Array.from(event.target.files));
              event.target.value = "";
            }}
          />
        </div>

        {hasFiles && <FileList />}

        <p className="visually-hidden" role="status">
          {uploading ? "Uploading" : hasFiles ? `${plural(uploaded, "file")} uploaded` : ""}
        </p>

        <div className={s.footer}>
          <Button onClick={() => navigate(-1)}>Cancel</Button>
          <Button variant="primary" disabled={uploaded === 0 || uploading} onClick={() => navigate("/upload/details")}>
            Continue
          </Button>
        </div>
      </div>
    </div>
  );
}

function FileList() {
  const flow = useUploadFlow();
  const photos = flow.sourceType === "image_pipeline";
  const [dragging, setDragging] = useState<string | null>(null);
  let page = 0;

  return (
    <div className={s.files}>
      <p className={s.filesCaption}>{dotJoin([plural(flow.items.length, "file"), photos && flow.items.length > 1 && "drag to put pages in order"])}</p>
      <ul>
        {flow.items.map((item, index) => {
          const pageNo = item.status === "rejected" ? null : ++page;
          return (
            <li
              key={item.key}
              className={`${s.file} ${dragging === item.key ? s.fileDragging : ""}`}
              draggable={photos && flow.items.length > 1}
              onDragStart={(event) => {
                setDragging(item.key);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => {
                if (!dragging || dragging === item.key) return;
                event.preventDefault();
                const from = flow.items.findIndex((candidate) => candidate.key === dragging);
                if (from !== -1 && from !== index) flow.move(dragging, from < index ? 1 : -1);
              }}
            >
              <Thumb item={item} />
              <div className={s.fileMain}>
                <p className={s.fileName}>{item.file.name}</p>
                <p className={item.status === "rejected" || item.status === "failed" ? s.fileProblem : s.fileMeta}>{metaLine(item, photos ? pageNo : null)}</p>
              </div>
              {photos && flow.items.length > 1 && (
                <span className={s.order}>
                  <button type="button" onClick={() => flow.move(item.key, -1)} disabled={index === 0} aria-label={`Move ${item.file.name} up`}>
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => flow.move(item.key, 1)}
                    disabled={index === flow.items.length - 1}
                    aria-label={`Move ${item.file.name} down`}
                  >
                    ↓
                  </button>
                </span>
              )}
              <StatusBadge item={item} />
              {item.status === "failed" && (
                <button type="button" className={s.fileAction} onClick={() => flow.retry(item.key)}>
                  Try again
                </button>
              )}
              <button type="button" className={s.fileAction} onClick={() => flow.remove(item.key)} aria-label={`Remove ${item.file.name}`}>
                Remove
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function metaLine(item: UploadItem, page: number | null): string {
  if (item.status === "rejected" || item.status === "failed") return item.reason ?? "This file could not be added.";
  return dotJoin([
    fileSize(item.file.size),
    page !== null && `Page ${page}`,
    item.status === "uploading" && `${Math.round(item.progress * 100)}% uploaded`,
  ]);
}

function StatusBadge({ item }: { item: UploadItem }) {
  switch (item.status) {
    case "uploaded":
      return <Badge>Uploaded</Badge>;
    case "uploading":
      return <Badge>Uploading</Badge>;
    case "failed":
      return <Badge tone="navy">Upload failed</Badge>;
    case "rejected":
      return <Badge tone="navy">Not added</Badge>;
  }
}

function Thumb({ item }: { item: UploadItem }) {
  return (
    <span className={s.thumb} aria-hidden="true">
      {item.previewUrl ? <img src={item.previewUrl} alt="" /> : extensionOf(item.file.name).slice(0, 4)}
    </span>
  );
}
