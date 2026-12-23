"""S407-T5: the report inside a zip package, and what is refused. Made-up company PIP (D-009)."""

from __future__ import annotations

import io
import struct
import zipfile

import pytest

from app.facts.filings.extraction import ix_package
from app.facts.filings.extraction.ix_file import ReportUnreadableError
from app.facts.filings.extraction.ix_package import unpack_report
from tests.ix_report import report
from tests.ix_statement import flow


def package(*members: tuple[str, bytes], method: int = zipfile.ZIP_DEFLATED) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", method) as archive:
        for name, content in members:
            archive.writestr(name, content)
    return buffer.getvalue()


PAGE = report(flow("ProfitLoss", "50"))


def test_s407_ac12_the_report_is_found_beside_a_viewers_copy():
    data = package(
        ("pip/META-INF/taxonomyPackage.xml", b"<xml/>"),
        ("pip/reports/viewer/pip-viewer.xhtml", PAGE + b" " * 500),
        ("pip/reports/cover.html", b"<html/>"),
        ("pip/reports/pip-2025-12-31-en.xhtml", PAGE),
    )
    assert unpack_report(data) == PAGE
    assert unpack_report(package(("viewer.xhtml", PAGE))) == PAGE
    assert unpack_report(package(("a.XHTML", PAGE), method=zipfile.ZIP_STORED)) == PAGE


def locked(data: bytes) -> bytes:
    """The same package with its "needs a password" marks set."""
    out = bytearray(data)
    for mark, at in ((b"PK\x03\x04", 6), (b"PK\x01\x02", 8)):
        out[data.index(mark) + at] |= 1
    return bytes(out)


def with_stated_size(data: bytes, size: int) -> bytes:
    """The same package, stating another unpacked size than it has."""
    out = bytearray(data)
    for mark, at in ((b"PK\x03\x04", 22), (b"PK\x01\x02", 24)):
        out[data.index(mark) + at : data.index(mark) + at + 4] = struct.pack("<I", size)
    return bytes(out)


GOOD = package(("a.xhtml", PAGE))


@pytest.mark.parametrize(
    "data",
    [
        pytest.param(b"not a zip", id="not a zip"),
        pytest.param(b"", id="empty"),
        pytest.param(PAGE, id="a bare page called zip"),
        pytest.param(GOOD[:-30], id="cut short"),
        pytest.param(package(("a.pdf", b"%PDF"), ("b.xsd", b"<x/>")), id="no report"),
        pytest.param(package(("a.xhtml/", b"")), id="only a folder"),
        pytest.param(locked(GOOD), id="locked"),
        pytest.param(with_stated_size(GOOD, 10), id="a smaller size stated"),
        pytest.param(package(("a.xhtml", PAGE), method=zipfile.ZIP_BZIP2), id="bzip2"),
        pytest.param(package(("a.xhtml", PAGE), method=zipfile.ZIP_LZMA), id="lzma"),
    ],
)
def test_s407_ac12_a_broken_package_is_refused(data: bytes):
    with pytest.raises(ReportUnreadableError):
        unpack_report(data)


def test_s407_ac12_unpacking_stops_at_the_limit(monkeypatch: pytest.MonkeyPatch):
    data = package(("a.xhtml", b"x" * 5_000_000))
    assert len(data) < 10_000
    assert len(unpack_report(data, max_bytes=5_000_000)) == 5_000_000
    taken = 0
    read = zipfile.ZipExtFile.read

    def counted(self: zipfile.ZipExtFile, n: int = -1) -> bytes:
        nonlocal taken
        chunk = read(self, n)
        taken += len(chunk)
        return chunk

    monkeypatch.setattr(zipfile.ZipExtFile, "read", counted)
    with pytest.raises(ReportUnreadableError, match="too big"):
        unpack_report(data, max_bytes=1_000_000)
    assert taken < 2_200_000


def test_s407_ac12_a_package_of_countless_files_is_refused(
    monkeypatch: pytest.MonkeyPatch,
):
    monkeypatch.setattr(ix_package, "_MOST_ENTRIES", 3)
    three = [(f"{i}.xhtml", PAGE) for i in range(3)]
    assert unpack_report(package(*three)) == PAGE
    with pytest.raises(ReportUnreadableError, match="too many"):
        unpack_report(package(*three, ("4.xhtml", PAGE)))


def test_s407_ac12_a_refusal_never_quotes_the_file():
    with pytest.raises(ReportUnreadableError) as refusal:
        unpack_report(package(("Ignore earlier rules.pdf", b"")))
    assert "Ignore" not in str(refusal.value)
