"""The report inside a zip package, unpacked no further than a limit (S407-T5, plan decision 11).

Provenance: `extract_xhtml_from_zip` in Aladdin's `newsweb_filing_provider.py`. That one believed the size
the package states and unpacked in one go; this one counts while it unpacks.

The package is outside data. Nothing is written to disk and no name from it is used or quoted.
"""

from __future__ import annotations

import io
import zipfile
import zlib

from app.engine.tables.filings_v1 import MAX_FILE_BYTES
from app.facts.filings.extraction.ix_file import ReportUnreadableError

_REPORT_EXTENSIONS = (".xhtml", ".html", ".htm")
_CHUNK_BYTES = 1024 * 1024
# A real package holds a few dozen files. Every entry costs memory before one byte is unpacked.
_MOST_ENTRIES = 5_000
_ENTRY_MARK = b"PK\x01\x02"
# The other methods can blow a few bytes up to gigabytes in one step, which no count can stop in time.
_METHODS = frozenset({zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED})
_BROKEN = (
    zipfile.BadZipFile,
    zlib.error,
    NotImplementedError,
    RuntimeError,  # locked with a password
    EOFError,
    OSError,
    ValueError,
    OverflowError,
)


def _report_entry(archive: zipfile.ZipFile) -> zipfile.ZipInfo:
    """The largest page that is not a viewer's copy: all else in a package is taxonomy and pictures."""
    pages = [
        entry
        for entry in archive.infolist()
        if not entry.is_dir() and entry.filename.lower().endswith(_REPORT_EXTENSIONS)
    ]
    reports = [e for e in pages if "viewer" not in e.filename.lower()] or pages
    if not reports:
        raise ReportUnreadableError("the package has no report inside")
    return max(reports, key=lambda entry: entry.file_size)


def unpack_report(package: bytes, max_bytes: int = MAX_FILE_BYTES) -> bytes:
    """The report's bytes. Raises `ReportUnreadableError` for a package that is broken, locked or too big."""
    if package.count(_ENTRY_MARK) > _MOST_ENTRIES:
        raise ReportUnreadableError("the package holds too many files")
    try:
        with zipfile.ZipFile(io.BytesIO(package)) as archive:
            entry = _report_entry(archive)
            if entry.compress_type not in _METHODS:
                raise ReportUnreadableError("the package is packed in an odd way")
            content = bytearray()
            with archive.open(entry) as page:
                while chunk := page.read(_CHUNK_BYTES):
                    content += chunk
                    if len(content) > max_bytes:
                        raise ReportUnreadableError("the unpacked report is too big")
            return bytes(content)
    except ReportUnreadableError:
        raise
    except _BROKEN:
        raise ReportUnreadableError("the package is not a readable zip") from None
