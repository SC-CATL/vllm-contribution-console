from __future__ import annotations

import re
from typing import Any

from fastapi import APIRouter, Depends, HTTPException

from app.api.deps import get_services
from app.core.container import Services
from app.domain.models import GateConfirmRequest

router = APIRouter(prefix="/api/prs", tags=["prs"])

# Local identifier for a PR being tracked under module 2 (e.g. "75001", "pr-75001").
_PR_REF_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$")


def _validate_pr_ref(pr_ref: str) -> str:
    value = (pr_ref or "").strip()
    if not _PR_REF_RE.match(value):
        raise ValueError(
            "pr_ref must be 1-40 chars of letters, digits, '.', '_' or '-'"
        )
    return value


def _pr_definitions(services: Services) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    flow = services.methodology.load().get("pr_flow") or {}
    return flow, flow.get("gates", [])


def _build_pr_track(services: Services, pr_ref: str) -> dict[str, Any]:
    flow, definitions = _pr_definitions(services)
    confirmations = services.gates.list_pr_track_confirmations(pr_ref)
    by_gate: dict[str, list[dict[str, Any]]] = {}
    for confirmation in confirmations:
        by_gate.setdefault(str(confirmation["gate_id"]), []).append(confirmation)

    gates: list[dict[str, Any]] = []
    confirmed_count = 0
    for definition in definitions:
        gate_id = definition["id"]
        gate_confirmations = by_gate.get(gate_id, [])
        is_confirmed = bool(gate_confirmations)
        if is_confirmed:
            confirmed_count += 1
        gates.append(
            {
                "id": gate_id,
                "number": definition["number"],
                "title": definition["title"],
                "stage": definition["stage"],
                "stage_title": definition["stage_title"],
                "anchor": definition["anchor"],
                "app_confirmed": is_confirmed,
                "confirmations": gate_confirmations,
                "status": "confirmed_app" if is_confirmed else "pending",
                "confirmed": is_confirmed,
            }
        )
    total = len(gates)
    return {
        "pr_ref": pr_ref,
        "flow_title": flow.get("title", ""),
        "gates": gates,
        "gate_progress": {
            "total": total,
            "confirmed": confirmed_count,
            "pending": total - confirmed_count,
        },
        "confirmations": confirmations,
    }


@router.get("")
def list_pr_tracks(services: Services = Depends(get_services)) -> dict:
    _, definitions = _pr_definitions(services)
    valid_ids = {gate["id"] for gate in definitions}
    total = len(definitions)
    confirmations = services.gates.list_pr_track_confirmations()

    grouped: dict[str, dict[str, Any]] = {}
    for confirmation in confirmations:  # newest first
        item = grouped.setdefault(
            str(confirmation["pr_ref"]),
            {"confirmations": [], "confirmed_ids": set()},
        )
        item["confirmations"].append(confirmation)
        if confirmation["gate_id"] in valid_ids:
            item["confirmed_ids"].add(confirmation["gate_id"])

    items: list[dict[str, Any]] = []
    for pr_ref, item in grouped.items():
        confirmed = len(item["confirmed_ids"])
        last = item["confirmations"][0]
        items.append(
            {
                "pr_ref": pr_ref,
                "gate_progress": {
                    "total": total,
                    "confirmed": confirmed,
                    "pending": total - confirmed,
                },
                "confirmation_count": len(item["confirmations"]),
                "last_confirmation": {
                    "gate_id": last["gate_id"],
                    "confirmed_by": last["confirmed_by"],
                    "created_at": last["created_at"],
                },
            }
        )
    return {"items": items}


@router.get("/{pr_ref}")
def get_pr_track(pr_ref: str, services: Services = Depends(get_services)) -> dict:
    try:
        clean_ref = _validate_pr_ref(pr_ref)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return _build_pr_track(services, clean_ref)


@router.post("/{pr_ref}/gates/{gate_id}/confirm")
def confirm_pr_track_gate(
    pr_ref: str,
    gate_id: str,
    payload: GateConfirmRequest,
    services: Services = Depends(get_services),
) -> dict:
    try:
        clean_ref = _validate_pr_ref(pr_ref)
        _, definitions = _pr_definitions(services)
        valid_ids = {gate["id"] for gate in definitions}
        if gate_id not in valid_ids:
            raise ValueError(f"unknown PR gate: {gate_id}")
        confirmation = services.gates.confirm_pr_track(
            pr_ref=clean_ref,
            gate_id=gate_id,
            confirmed_by=payload.confirmed_by,
            note=payload.note,
        )
        pr_track = _build_pr_track(services, clean_ref)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"confirmation": confirmation, "pr": pr_track}
