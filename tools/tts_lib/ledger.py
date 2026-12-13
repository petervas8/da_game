"""Spend guard. Every paid request is reserved (worst case) before it is sent and settled after.

The ledger is a JSON file written atomically (temp file + os.replace) under an exclusive flock,
so a crash can never leave a half-written file, and two processes cannot both pass the cap check.
A reservation left behind by a crash is counted as spent at its worst-case value: we cannot know
whether Google billed it, so we assume it did.
"""
from __future__ import annotations

import contextlib
import fcntl
import json
import os
import pathlib
import time
import uuid

HARD_CAP_USD = 4.00


class BudgetExceeded(RuntimeError):
    pass


class Ledger:
    def __init__(self, path: pathlib.Path, lock_path: pathlib.Path, cap_usd: float = HARD_CAP_USD):
        if cap_usd > HARD_CAP_USD:
            raise ValueError(f"Cap cannot be raised above {HARD_CAP_USD:.2f} USD (asked {cap_usd}).")
        if cap_usd <= 0:
            raise ValueError("Cap must be positive.")
        self.path = pathlib.Path(path)
        self.lock_path = pathlib.Path(lock_path)
        self.cap = cap_usd

    # ---- file helpers -------------------------------------------------
    @contextlib.contextmanager
    def _locked(self):
        self.lock_path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.lock_path, "a+") as fh:
            fcntl.flock(fh, fcntl.LOCK_EX)
            try:
                yield
            finally:
                fcntl.flock(fh, fcntl.LOCK_UN)

    def _read(self) -> dict:
        if not self.path.exists():
            return {"currency": "USD", "note": "Estimated paid-price spend. No secrets in this file.",
                    "spent_usd": 0.0, "reserved": {}, "entries": []}
        return json.loads(self.path.read_text())

    def _write(self, data: dict) -> None:
        data["spent_usd"] = round(sum(e["usd"] for e in data["entries"]), 6)
        by_model: dict[str, dict] = {}
        for e in data["entries"]:
            m = by_model.setdefault(e["model"], {"calls": 0, "input_tokens": 0, "output_tokens": 0, "usd": 0.0})
            m["calls"] += 1
            m["input_tokens"] += e.get("input_tokens", 0)
            m["output_tokens"] += e.get("output_tokens", 0)
            m["usd"] = round(m["usd"] + e["usd"], 6)
        data["by_model"] = by_model
        data["updated"] = time.strftime("%Y-%m-%dT%H:%M:%S%z")
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(self.path.suffix + f".tmp{os.getpid()}")
        tmp.write_text(json.dumps(data, indent=1))
        os.replace(tmp, self.path)

    # ---- public API ---------------------------------------------------
    def totals(self) -> tuple[float, float]:
        with self._locked():
            d = self._read()
        spent = sum(e["usd"] for e in d["entries"])
        reserved = sum(r["usd"] for r in d["reserved"].values())
        return spent, reserved

    def recover_orphans(self) -> int:
        """Turn reservations left by a crashed run into spent entries at worst-case cost."""
        with self._locked():
            d = self._read()
            n = len(d["reserved"])
            for rid, r in d["reserved"].items():
                d["entries"].append({**r, "id": rid, "input_tokens": 0, "output_tokens": 0,
                                     "usage_source": "orphaned_reservation_counted_at_worst_case"})
            d["reserved"] = {}
            if n:
                self._write(d)
            return n

    def reserve(self, usd: float, **meta) -> str:
        if usd < 0:
            raise ValueError("negative reservation")
        with self._locked():
            d = self._read()
            spent = sum(e["usd"] for e in d["entries"])
            reserved = sum(r["usd"] for r in d["reserved"].values())
            if spent + reserved + usd > self.cap + 1e-12:
                raise BudgetExceeded(
                    f"Refusing request: spent {spent:.4f} + reserved {reserved:.4f} + this {usd:.4f} "
                    f"> cap {self.cap:.2f} USD")
            rid = uuid.uuid4().hex[:12]
            d["reserved"][rid] = {"usd": round(usd, 6), "ts": time.strftime("%Y-%m-%dT%H:%M:%S"), **meta}
            self._write(d)
            return rid

    def settle(self, rid: str, usd: float, input_tokens: int, output_tokens: int, usage_source: str,
               **meta) -> float:
        with self._locked():
            d = self._read()
            r = d["reserved"].pop(rid, None)
            if r is None:
                raise KeyError(f"unknown reservation {rid}")
            d["entries"].append({**r, **meta, "id": rid, "usd": round(usd, 6), "input_tokens": input_tokens,
                                 "output_tokens": output_tokens, "usage_source": usage_source,
                                 "reserved_usd": r["usd"]})
            self._write(d)
            return sum(e["usd"] for e in d["entries"])

    def release(self, rid: str, reason: str) -> None:
        """The request certainly did not reach billing (e.g. connection refused before sending, or a 4xx
        that Google does not bill). Recorded with zero cost for the audit trail."""
        with self._locked():
            d = self._read()
            r = d["reserved"].pop(rid, None)
            if r is not None:
                d["entries"].append({**r, "id": rid, "usd": 0.0, "input_tokens": 0, "output_tokens": 0,
                                     "usage_source": f"released: {reason}", "reserved_usd": r["usd"]})
                self._write(d)
