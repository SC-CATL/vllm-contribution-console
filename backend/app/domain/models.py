from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class LanguageCheckRequest(BaseModel):
    text: str = Field(default="", max_length=200_000)
    kind: Literal["comment", "pr", "review", "other"] | None = None


class GateConfirmRequest(BaseModel):
    confirmed_by: str = Field(min_length=1, max_length=120)
    note: str = Field(default="", max_length=4000)


class DraftCreateRequest(BaseModel):
    issue: str = Field(default="", max_length=40)
    kind: Literal["comment", "pr", "review", "other"] = "comment"
    title: str = Field(default="", max_length=300)
    body: str = Field(default="", max_length=200_000)


class DraftUpdateRequest(BaseModel):
    title: str | None = Field(default=None, max_length=300)
    body: str | None = Field(default=None, max_length=200_000)
    kind: Literal["comment", "pr", "review", "other"] | None = None


class DraftDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected", "draft"]
    reviewer: str = Field(default="", max_length=120)
    note: str = Field(default="", max_length=4000)
