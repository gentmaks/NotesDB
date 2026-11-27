const uploadForm = document.querySelector("#upload-form");
const noteTitleInput = document.querySelector("#note-title");
const noteFileInput = document.querySelector("#note-file");
const uploadButton = document.querySelector("#upload-button");
const uploadStatus = document.querySelector("#upload-status");
const refreshButton = document.querySelector("#refresh-button");
const downloadSlot = document.querySelector("#download-slot");

let courseId = null;

function setUploadStatus(message, state = "") {
  uploadStatus.textContent = message;
  uploadStatus.className = `status ${state}`.trim();
}

function fileDetails(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".tex")) {
    return { kind: "tex_source", mimeType: "application/x-tex" };
  }
  if (name.endsWith(".pdf")) {
    return { kind: "compiled_pdf", mimeType: "application/pdf" };
  }
  throw new Error("Choose a .tex or .pdf file.");
}

function titleFromFilename(filename) {
  return filename.replace(/\.[^.]+$/, "") || filename;
}

async function sha256(file) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.detail || `Request failed (${response.status}).`);
  }
  return body;
}

function renderLatestNote(payload) {
  const note = document.createElement("article");
  note.className = "download-note";

  const title = document.createElement("h3");
  title.textContent = payload.note.title;

  const description = document.createElement("p");
  description.textContent = `${payload.file.original_filename} · verified`;

  const download = document.createElement("a");
  download.className = "download-link";
  download.href = payload.download_url;
  download.textContent = "Download this note";

  note.append(title, description, download);
  downloadSlot.replaceChildren(note);
}

async function refreshLatestNote() {
  refreshButton.disabled = true;
  downloadSlot.replaceChildren(Object.assign(document.createElement("p"), {
    className: "muted",
    textContent: "Checking for the latest verified note…",
  }));

  try {
    const latest = await requestJson("/notes/latest/download");
    renderLatestNote(latest);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load a note.";
    downloadSlot.replaceChildren(Object.assign(document.createElement("p"), {
      className: "muted",
      textContent: message.includes("no verified")
        ? "No verified .tex or .pdf note is available yet."
        : message,
    }));
  } finally {
    refreshButton.disabled = false;
  }
}

async function loadDevelopmentContext() {
  try {
    const context = await requestJson("/dev/context");
    courseId = context.courses[0]?.id ?? null;
    if (!courseId) {
      throw new Error("The development actor does not have a course.");
    }
    setUploadStatus(`Ready to upload to ${context.courses[0].code}.`, "success");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load development context.";
    setUploadStatus(message, "error");
    uploadButton.disabled = true;
  }
}

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const file = noteFileInput.files[0];
  if (!file || !courseId) {
    setUploadStatus("Choose a file after the development course has loaded.", "error");
    return;
  }

  try {
    const details = fileDetails(file);
    uploadButton.disabled = true;
    setUploadStatus("Hashing the file…");
    const digest = await sha256(file);

    setUploadStatus("Creating the note and upload target…");
    const created = await requestJson("/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        course_id: courseId,
        title: noteTitleInput.value.trim() || titleFromFilename(file.name),
        source_type: "typeset",
        file: {
          kind: details.kind,
          filename: file.name,
          mime_type: details.mimeType,
          size_bytes: file.size,
          sha256: digest,
        },
      }),
    });

    setUploadStatus("Uploading file bytes…");
    const uploaded = await fetch(created.upload.url, {
      method: "PUT",
      headers: created.upload.headers,
      body: file,
    });
    if (!uploaded.ok) {
      throw new Error(`Object storage upload failed (${uploaded.status}).`);
    }

    setUploadStatus("Verifying the uploaded file…");
    await requestJson(`/note-files/${created.file.id}/complete`, { method: "POST" });
    setUploadStatus("Upload verified. The latest note is ready to download.", "success");
    uploadForm.reset();
    await refreshLatestNote();
  } catch (error) {
    const message = error instanceof Error ? error.message : "The upload could not be completed.";
    setUploadStatus(message, "error");
  } finally {
    uploadButton.disabled = false;
  }
});

refreshButton.addEventListener("click", refreshLatestNote);

await loadDevelopmentContext();
await refreshLatestNote();
