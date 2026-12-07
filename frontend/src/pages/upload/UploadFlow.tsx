import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Outlet, useSearchParams } from "react-router";
import { useApi } from "../../api/ApiProvider";
import { useCurrentUser } from "../../api/hooks";
import type { SourceType, StagedFile, Visibility } from "../../api/types";
import { QueryBoundary } from "../../components/QueryBoundary";
import { rejectionReason } from "../../lib/uploadRules";
import { UploadLocked } from "./UploadLocked";

export const UPLOAD_STEPS = ["Files", "Details", "Processing"];

export interface UploadItem {
  key: string;
  file: File;
  /** "rejected" never started (wrong type, too large); "failed" started and lost its connection. */
  status: "uploading" | "uploaded" | "rejected" | "failed";
  /** 0 to 1 while uploading. */
  progress: number;
  reason?: string;
  staged?: StagedFile;
  /** Object URL for a thumbnail, for image files. */
  previewUrl?: string;
}

export interface UploadDetailsDraft {
  courseId: number | null;
  title: string;
  lectureDate: string;
  topicIds: number[];
  tags: string;
  visibility: Visibility;
}

interface UploadFlowValue {
  sourceType: SourceType;
  setSourceType: (value: SourceType) => void;
  items: UploadItem[];
  addFiles: (files: Iterable<File>) => void;
  remove: (key: string) => void;
  retry: (key: string) => void;
  /** Moves a file one place up (-1) or down (1) in the page order. */
  move: (key: string, delta: -1 | 1) => void;
  details: UploadDetailsDraft;
  setDetails: (patch: Partial<UploadDetailsDraft>) => void;
  reset: () => void;
}

const UploadFlowContext = createContext<UploadFlowValue | null>(null);

export function useUploadFlow(): UploadFlowValue {
  const value = useContext(UploadFlowContext);
  if (!value) throw new Error("useUploadFlow must be used inside the upload routes.");
  return value;
}

const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

let nextKey = 0;

function UploadFlowProvider({ initialCourseId, children }: { initialCourseId: number | null; children: ReactNode }) {
  const api = useApi();
  const [sourceType, setType] = useState<SourceType>("image_pipeline");
  const [items, setItems] = useState<UploadItem[]>([]);
  const [details, setDetailsState] = useState<UploadDetailsDraft>({
    courseId: initialCourseId,
    title: "",
    lectureDate: today(),
    topicIds: [],
    tags: "",
    visibility: "course",
  });
  const aborts = useRef(new Map<string, AbortController>());
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const patchItem = useCallback((key: string, patch: Partial<UploadItem>) => {
    setItems((list) => list.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  }, []);

  const start = useCallback(
    (key: string, file: File, type: SourceType) => {
      const controller = new AbortController();
      aborts.current.set(key, controller);
      api
        .uploadFile(file, { sourceType: type, signal: controller.signal, onProgress: (progress) => patchItem(key, { progress }) })
        .then((staged) => patchItem(key, { status: "uploaded", progress: 1, staged }))
        .catch((error: unknown) => {
          if (error instanceof DOMException && error.name === "AbortError") return;
          patchItem(key, { status: "failed", reason: "The upload did not finish. Check your connection." });
        })
        .finally(() => aborts.current.delete(key));
    },
    [api, patchItem],
  );

  const addFiles = useCallback(
    (files: Iterable<File>) => {
      const added: UploadItem[] = [];
      let accepted = itemsRef.current.filter((item) => item.status !== "rejected").length;
      for (const file of files) {
        const key = `file-${++nextKey}`;
        const reason = rejectionReason(file, sourceType, accepted);
        if (reason) {
          added.push({ key, file, status: "rejected", progress: 0, reason });
          continue;
        }
        accepted++;
        added.push({
          key,
          file,
          status: "uploading",
          progress: 0,
          previewUrl: file.type.startsWith("image/") && file.type !== "image/heic" ? URL.createObjectURL(file) : undefined,
        });
        start(key, file, sourceType);
      }
      setItems((list) => [...list, ...added]);
    },
    [sourceType, start],
  );

  const remove = useCallback((key: string) => {
    aborts.current.get(key)?.abort();
    setItems((list) => {
      const item = list.find((candidate) => candidate.key === key);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      return list.filter((candidate) => candidate.key !== key);
    });
  }, []);

  const retry = useCallback(
    (key: string) => {
      const item = itemsRef.current.find((candidate) => candidate.key === key);
      if (!item) return;
      patchItem(key, { status: "uploading", progress: 0, reason: undefined });
      start(key, item.file, sourceType);
    },
    [patchItem, sourceType, start],
  );

  const move = useCallback((key: string, delta: -1 | 1) => {
    setItems((list) => {
      const from = list.findIndex((item) => item.key === key);
      const to = from + delta;
      if (from === -1 || to < 0 || to >= list.length) return list;
      const next = [...list];
      [next[from], next[to]] = [next[to]!, next[from]!];
      return next;
    });
  }, []);

  const clearItems = useCallback(() => {
    aborts.current.forEach((controller) => controller.abort());
    itemsRef.current.forEach((item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl));
    setItems([]);
  }, []);

  const setSourceType = useCallback(
    (value: SourceType) => {
      setType((current) => {
        if (current !== value) clearItems();
        return value;
      });
    },
    [clearItems],
  );

  const setDetails = useCallback((patch: Partial<UploadDetailsDraft>) => setDetailsState((current) => ({ ...current, ...patch })), []);

  const reset = useCallback(() => {
    clearItems();
    setDetailsState((current) => ({ ...current, title: "", topicIds: [], tags: "" }));
  }, [clearItems]);

  // Stop transfers that are still running when the person leaves the upload pages.
  useEffect(() => {
    const running = aborts.current;
    return () => running.forEach((controller) => controller.abort());
  }, []);

  const value = useMemo(
    () => ({ sourceType, setSourceType, items, addFiles, remove, retry, move, details, setDetails, reset }),
    [sourceType, setSourceType, items, addFiles, remove, retry, move, details, setDetails, reset],
  );
  return <UploadFlowContext.Provider value={value}>{children}</UploadFlowContext.Provider>;
}

/**
 * Parent of the upload routes. Keeps the chosen files and details while the
 * person moves between steps, and shows "Finish training to upload" (6.4)
 * instead of any upload step until training is complete.
 */
export function UploadLayout() {
  const user = useCurrentUser();
  const [params] = useSearchParams();
  const course = params.get("course");
  return (
    <QueryBoundary queries={[user]} loadingLabel="Loading">
      {() => {
        const training = user.data!.training;
        const left = training.totalModules - training.completedModuleIds.length;
        if (left > 0) return <UploadLocked modulesLeft={left} />;
        return (
          <UploadFlowProvider initialCourseId={course ? Number(course) : null}>
            <Outlet />
          </UploadFlowProvider>
        );
      }}
    </QueryBoundary>
  );
}
