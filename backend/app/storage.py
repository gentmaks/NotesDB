"""Private S3-compatible object storage for note files.

The database stores the returned bucket/key and file metadata. File contents
stay in object storage. The same client works with AWS S3 and local MinIO.
"""

from __future__ import annotations

import base64
import hashlib
import os
import re
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)

FileKind = Literal["original_image", "tex_source", "compiled_pdf", "accessible_html"]


@dataclass(frozen=True)
class ObjectReference:
    bucket: str
    key: str
    sha256: str
    mime_type: str
    size_bytes: int


@dataclass(frozen=True)
class UploadTarget:
    bucket: str
    key: str
    url: str
    headers: dict[str, str]
    expires_in: int


def _safe_filename(filename: str) -> str:
    """Keep a readable filename while excluding path components/control chars."""
    leaf = filename.replace("\\", "/").rsplit("/", 1)[-1]
    leaf = re.sub(r"[^A-Za-z0-9._-]+", "_", leaf).strip("._")
    return leaf[:160] or "file"


class ObjectStorage:
    """Thin wrapper around an S3-compatible private bucket."""

    def __init__(self) -> None:
        self.bucket = os.getenv("S3_BUCKET", "").strip()
        if not self.bucket:
            raise RuntimeError("S3_BUCKET must be set before object storage is used")

        endpoint_url = os.getenv("S3_ENDPOINT_URL", "").strip() or None
        region = os.getenv("AWS_REGION", "us-east-1")

        # Import on use so API routes unrelated to storage can still start if
        # optional storage dependencies have not been installed yet.
        try:
            import boto3
            from botocore.config import Config
        except ImportError as exc:  # pragma: no cover - environment dependent
            raise RuntimeError(
                "Install backend requirements to use S3 storage"
            ) from exc

        self.client = boto3.client(
            "s3",
            endpoint_url=endpoint_url,
            region_name=region,
            config=Config(s3={"addressing_style": "path"}),
        )

    @staticmethod
    def _key(note_id: int, kind: FileKind, filename: str) -> str:
        if note_id <= 0:
            raise ValueError("note_id must be a positive integer")
        if kind not in {
            "original_image",
            "tex_source",
            "compiled_pdf",
            "accessible_html",
        }:
            raise ValueError("unsupported note file kind")
        return f"notes/{note_id}/{kind}/{uuid.uuid4().hex}/{_safe_filename(filename)}"

    def upload_bytes(
        self,
        *,
        note_id: int,
        kind: FileKind,
        filename: str,
        mime_type: str,
        content: bytes,
    ) -> ObjectReference:
        """Upload bytes from a trusted backend process and return DB metadata."""
        key = self._key(note_id, kind, filename)
        digest = hashlib.sha256(content).hexdigest()
        self.client.put_object(
            Bucket=self.bucket,
            Key=key,
            Body=content,
            ContentType=mime_type,
            Metadata={"sha256": digest},
        )
        return ObjectReference(self.bucket, key, digest, mime_type, len(content))

    def create_upload_target(
        self,
        *,
        note_id: int,
        kind: FileKind,
        filename: str,
        mime_type: str,
        sha256: str,
        expires_in: int = 900,
    ) -> UploadTarget:
        """Create a short-lived browser upload URL for a new, unique object."""
        if not 1 <= expires_in <= 3600:
            raise ValueError("expires_in must be between 1 and 3600 seconds")
        if not re.fullmatch(r"[0-9a-f]{64}", sha256):
            raise ValueError("sha256 must be a lowercase 64-character hex digest")
        key = self._key(note_id, kind, filename)
        checksum = base64.b64encode(bytes.fromhex(sha256)).decode("ascii")
        params = {
            "Bucket": self.bucket,
            "Key": key,
            "ContentType": mime_type,
            "ChecksumSHA256": checksum,
            "Metadata": {"sha256": sha256},
        }
        url = self.client.generate_presigned_url(
            "put_object", Params=params, ExpiresIn=expires_in
        )
        return UploadTarget(
            bucket=self.bucket,
            key=key,
            url=url,
            headers={
                "Content-Type": mime_type,
                "x-amz-checksum-sha256": checksum,
                "x-amz-meta-sha256": sha256,
            },
            expires_in=expires_in,
        )

    def inspect_object(self, *, key: str) -> ObjectReference:
        """Read stored object metadata after a direct client upload."""
        head = self.client.head_object(Bucket=self.bucket, Key=key)
        return ObjectReference(
            bucket=self.bucket,
            key=key,
            sha256=head.get("Metadata", {}).get("sha256", ""),
            mime_type=head.get("ContentType", "application/octet-stream"),
            size_bytes=int(head["ContentLength"]),
        )

    def create_download_url(self, *, key: str, expires_in: int = 900) -> str:
        """Create a short-lived URL to read an object from the private bucket."""
        if not 1 <= expires_in <= 3600:
            raise ValueError("expires_in must be between 1 and 3600 seconds")

        return self.client.generate_presigned_url(
            "get_object",
            Params={"Bucket": self.bucket, "Key": key},
            ExpiresIn=expires_in,
        )


_storage: ObjectStorage | None = None


def get_storage() -> ObjectStorage:
    """Return the process-wide storage client, initializing it on first use."""
    global _storage
    if _storage is None:
        _storage = ObjectStorage()
    return _storage
