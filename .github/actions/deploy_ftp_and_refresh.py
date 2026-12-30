#!/usr/bin/env python3
"""Upload DSM 7.2 SPK packages to FTP, prune old versions, and refresh SSPKS index."""

import ftplib
import json
import os
import posixpath
import re
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path


DEFAULT_FTP_PORT = 21
DEFAULT_REMOTE_DIR = "/spk7.ainas.cc/packages"
DEFAULT_UPDATE_URL = "https://spk7.ainas.cc/?action=upspk7"
DEFAULT_KEEP_VERSIONS = 5
DEFAULT_MAX_WORKERS = 2
MAX_UPLOAD_ATTEMPTS = 5
SPK_NAME_RE = re.compile(r"^(.+?)_([A-Za-z0-9]+-[0-9.]+)_(.+)\.spk$")


def parse_spk_filename(filename: str):
    m = SPK_NAME_RE.match(filename)
    if not m:
        return None
    return m.group(1), m.group(2), m.group(3)


def natural_version_key(version_str: str):
    tokens = re.findall(r"\d+|[^\d._-]+", version_str)
    return [(0, int(tok)) if tok.isdigit() else (1, tok.lower()) for tok in tokens]


def open_ftp(host: str, port: int, user: str, password: str, remote_dir: str) -> ftplib.FTP:
    ftp = ftplib.FTP()
    ftp.connect(host, port, timeout=120)
    if ftp.sock is not None:
        ftp.sock.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
    ftp.login(user, password)
    ftp.set_pasv(True)
    ftp.voidcmd("TYPE I")
    ftp.cwd(remote_dir)
    return ftp


def close_ftp(ftp: ftplib.FTP | None) -> None:
    if ftp is None:
        return
    try:
        ftp.quit()
    except Exception:
        try:
            ftp.close()
        except Exception:
            pass


def remote_size(ftp: ftplib.FTP, remote_path: str) -> int | None:
    try:
        return ftp.size(remote_path)
    except ftplib.error_perm:
        return None


def upload_single_spk(
    spk_path: Path,
    host: str,
    port: int,
    user: str,
    password: str,
    remote_dir: str,
) -> None:
    filename = spk_path.name
    local_size = spk_path.stat().st_size
    temp_name = f"{filename}.uploading"
    remote_temp = posixpath.join(remote_dir, temp_name)
    remote_final = posixpath.join(remote_dir, filename)

    last_err = None
    for attempt in range(1, MAX_UPLOAD_ATTEMPTS + 1):
        ftp = None
        try:
            ftp = open_ftp(host, port, user, password, remote_dir)
            existing = remote_size(ftp, remote_final)
            if existing is not None and existing == local_size:
                print(
                    f"Skipped {filename} (already present on FTP with same size {local_size} bytes)",
                    flush=True,
                )
                return

            offset = remote_size(ftp, remote_temp)
            if offset is not None and 0 < offset < local_size:
                print(
                    f"Resuming {filename} from {offset}/{local_size} bytes (attempt {attempt}/{MAX_UPLOAD_ATTEMPTS})...",
                    flush=True,
                )
                try:
                    with spk_path.open("rb") as f:
                        f.seek(offset)
                        ftp.storbinary(f"STOR {remote_temp}", f, blocksize=65536, rest=offset)
                except ftplib.all_errors as rest_err:
                    print(
                        f"Resume unsupported/failed for {filename} ({rest_err}), restarting from 0...",
                        file=sys.stderr,
                        flush=True,
                    )
                    with spk_path.open("rb") as f:
                        ftp.storbinary(f"STOR {remote_temp}", f, blocksize=65536)
            else:
                with spk_path.open("rb") as f:
                    ftp.storbinary(f"STOR {remote_temp}", f, blocksize=65536)

            try:
                ftp.rename(remote_temp, remote_final)
            except ftplib.all_errors:
                try:
                    ftp.delete(remote_final)
                except Exception:
                    pass
                try:
                    ftp.rename(remote_temp, remote_final)
                except ftplib.all_errors:
                    try:
                        ftp.delete(remote_temp)
                    except Exception:
                        pass
                    with spk_path.open("rb") as f:
                        ftp.storbinary(f"STOR {remote_final}", f, blocksize=65536)

            print(f"Uploaded {filename} ({local_size} bytes) -> {remote_final}", flush=True)
            return
        except (ftplib.all_errors, OSError) as exc:
            last_err = exc
            print(
                f"[RETRY {attempt}/{MAX_UPLOAD_ATTEMPTS}] FTP upload failed for {filename}: {exc}",
                file=sys.stderr,
                flush=True,
            )
            if attempt < MAX_UPLOAD_ATTEMPTS:
                time.sleep(min(30, 2 ** attempt))
        finally:
            close_ftp(ftp)

    raise RuntimeError(f"Failed to upload {filename} after {MAX_UPLOAD_ATTEMPTS} attempts: {last_err}")


def prune_old_versions(
    ftp: ftplib.FTP,
    remote_dir: str,
    keep_versions: int,
    protected_names: set[str],
) -> None:
    if keep_versions <= 0:
        print("FTP version pruning disabled (FTP_KEEP_VERSIONS <= 0).", flush=True)
        return

    entries = ftp.nlst(remote_dir)
    groups: dict[tuple[str, str], list[tuple[tuple, str]]] = defaultdict(list)
    for entry in entries:
        fname = posixpath.basename(entry)
        if not fname.endswith(".spk"):
            continue
        parsed = parse_spk_filename(fname)
        if not parsed:
            continue
        pkg_name, arch_dsm, version_str = parsed
        groups[(pkg_name, arch_dsm)].append((natural_version_key(version_str), fname))

    deleted_count = 0
    for (pkg_name, arch_dsm), items in sorted(groups.items()):
        items.sort(key=lambda item: (item[0], item[1]), reverse=True)
        for idx, (_, fname) in enumerate(items):
            if idx < keep_versions or fname in protected_names:
                continue
            remote_path = posixpath.join(remote_dir, fname)
            try:
                ftp.delete(remote_path)
                deleted_count += 1
                print(
                    f"Pruned old SPK ({pkg_name} / {arch_dsm}, keep={keep_versions}): {fname}",
                    flush=True,
                )
            except ftplib.error_perm as exc:
                if not str(exc).startswith("550"):
                    print(
                        f"::warning::Failed to delete old SPK {fname}: {exc}",
                        file=sys.stderr,
                        flush=True,
                    )

    print(f"Prune summary: keep_versions={keep_versions}, deleted={deleted_count}", flush=True)


def upload_spks_to_ftp(spk_files: list[Path]) -> None:
    host = os.environ.get("FTP_HOST", "").strip()
    user = os.environ.get("FTP_USERNAME", "").strip()
    password = os.environ.get("FTP_PASSWORD", "").strip()
    port_raw = os.environ.get("FTP_PORT", "").strip()
    port = int(port_raw) if port_raw else DEFAULT_FTP_PORT
    remote_dir = (os.environ.get("FTP_REMOTE_DIR", "").strip() or DEFAULT_REMOTE_DIR).rstrip("/") or "/"
    keep_raw = os.environ.get("FTP_KEEP_VERSIONS", "").strip()
    keep_versions = int(keep_raw) if keep_raw else DEFAULT_KEEP_VERSIONS
    workers_raw = os.environ.get("FTP_MAX_WORKERS", "").strip()
    max_workers = max(1, int(workers_raw)) if workers_raw else DEFAULT_MAX_WORKERS

    if not host or not user or not password:
        raise RuntimeError(
            "Missing required FTP secrets: FTP_HOST, FTP_USERNAME, and FTP_PASSWORD must be configured."
        )

    workers = min(max_workers, len(spk_files))
    print(f"Starting FTP upload ({len(spk_files)} file(s), workers={workers})...", flush=True)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [
            pool.submit(upload_single_spk, spk_path, host, port, user, password, remote_dir)
            for spk_path in spk_files
        ]
        for fut in as_completed(futures):
            fut.result()

    ftp = None
    try:
        ftp = open_ftp(host, port, user, password, remote_dir)
        prune_old_versions(
            ftp,
            remote_dir,
            keep_versions,
            {p.name for p in spk_files},
        )
    finally:
        close_ftp(ftp)


def post_update_step(url: str, token: str, payload: dict[str, str]) -> dict:
    encoded = urllib.parse.urlencode(payload).encode("utf-8")
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        "X-SSpkS-Token": token,
        "User-Agent": "spksrc-build-spk/1.0",
    }

    for attempt in range(4):
        req = urllib.request.Request(url, data=encoded, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                return json.loads(raw)
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            if exc.code in (401, 403, 404, 429):
                raise RuntimeError(f"Index refresh rejected with HTTP {exc.code}: {body}") from exc
            if exc.code == 409 or exc.code >= 500:
                if attempt == 3:
                    raise RuntimeError(f"Index refresh failed after retries (HTTP {exc.code}): {body}") from exc
                wait = 2 ** attempt
                print(f"[RETRY {attempt + 1}/3] HTTP {exc.code}, waiting {wait}s...", file=sys.stderr, flush=True)
                time.sleep(wait)
                continue
            raise RuntimeError(f"Index refresh failed with HTTP {exc.code}: {body}") from exc
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            if attempt == 3:
                raise RuntimeError(f"Index refresh request error after retries: {exc}") from exc
            wait = 2 ** attempt
            print(f"[RETRY {attempt + 1}/3] {exc}, waiting {wait}s...", file=sys.stderr, flush=True)
            time.sleep(wait)

    raise RuntimeError("Unreachable")


def refresh_sspks_index() -> None:
    token = os.environ.get("SSPKS_UPDATE_TOKEN", "").strip()
    if not token:
        print(
            "::warning::FTP upload succeeded, but SSPKS_UPDATE_TOKEN secret is not set; "
            "skipping automatic index refresh.",
            flush=True,
        )
        return

    update_url = os.environ.get("SSPKS_UPDATE_URL", "").strip() or DEFAULT_UPDATE_URL
    print(f"Triggering incremental index refresh at {update_url} ...", flush=True)

    data = post_update_step(update_url, token, {"operation": "start", "mode": "incremental"})
    if data.get("type") == "error":
        raise RuntimeError(f"Index start failed: {data.get('message', data)}")

    job_id = data.get("job")
    if not isinstance(job_id, str) or not job_id:
        raise RuntimeError(f"Invalid start response from SSPKS: {data}")

    after = int(data.get("after", 0))
    print(f"Started index job {job_id} (percent={data.get('percent', 0)}%)", flush=True)

    while data.get("type") != "complete":
        time.sleep(0.2)
        data = post_update_step(
            update_url,
            token,
            {"operation": "step", "job": job_id, "after": str(after)},
        )
        if data.get("type") == "error":
            raise RuntimeError(f"Index step failed: {data.get('message', data)}")
        for ev in data.get("events", []):
            if ev.get("type") == "failure":
                print(
                    f"INDEX FAILURE: {ev.get('name', 'unknown')} -> {ev.get('detail', '')}",
                    file=sys.stderr,
                    flush=True,
                )
        after = int(data.get("after", after))
        print(
            f"Progress: {data.get('percent', 0)}% phase={data.get('phase')} "
            f"file={data.get('file', '')}",
            flush=True,
        )

    failed = int(data.get("failed", 0))
    print(
        "Index refresh complete: "
        f"total={data.get('total', 0)}, added={data.get('added', 0)}, "
        f"changed={data.get('changed', 0)}, unchanged={data.get('unchanged', 0)}, "
        f"deleted={data.get('deleted', 0)}, failed={failed}",
        flush=True,
    )
    if failed > 0:
        raise RuntimeError(f"Index refresh reported {failed} failed package(s).")


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: deploy_ftp_and_refresh.py <packages_dir>", file=sys.stderr)
        return 2

    pkg_dir = Path(sys.argv[1])
    if not pkg_dir.is_dir():
        print(f"Package directory {pkg_dir} does not exist; nothing to deploy.", flush=True)
        return 0

    spk_files = sorted(pkg_dir.rglob("*.spk"))
    if not spk_files:
        print(f"No .spk files found under {pkg_dir}; skipping FTP upload and index refresh.", flush=True)
        return 0

    print(f"Found {len(spk_files)} DSM 7.2 SPK file(s) to deploy:", flush=True)
    for f in spk_files:
        print(f" - {f.name}", flush=True)

    upload_spks_to_ftp(spk_files)
    refresh_sspks_index()
    return 0


if __name__ == "__main__":
    sys.exit(main())
