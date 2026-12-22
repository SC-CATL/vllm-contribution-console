from __future__ import annotations

from app.application.language_service import LanguageService

service = LanguageService()


def finding_ids(result: dict) -> set[str]:
    return {item["rule_id"] for item in result["findings"]}


def finding_categories(result: dict) -> set[str]:
    return {item["category"] for item in result["findings"]}


def test_empty_text_is_manual_review_not_clear() -> None:
    result = service.check("")
    assert result["verdict"] == "review"
    assert result["findings"] == []
    assert result["manual_review_required"] is True
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["human_review"]["status"] == "manual"
    assert checklist["tone"]["status"] == "manual"


def test_clean_courteous_text_is_clear_and_discloses_limits() -> None:
    text = (
        "Thanks for the detailed report! If I may be missing something, would it "
        "make sense to look at parser_engine.py:120? I would be glad to help if "
        "that is okay with you."
    )
    result = service.check(text)
    assert result["verdict"] == "clear"
    assert result["findings"] == []
    assert result["score"] == 100
    assert result["manual_review_required"] is True
    assert "不能替代人工判断" in result["disclaimer"]
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["human_review"]["status"] == "manual"
    assert checklist["human_review"]["detail"].endswith("本应用不执行发布。")


def test_command_pressure_confrontational_emotional_are_blocked() -> None:
    text = "ASAP, fix this! Actually this is obviously wrong. Any update?"
    result = service.check(text)
    assert result["verdict"] == "block"
    assert result["summary"]["errors"] >= 2
    assert result["summary"]["warnings"] >= 2
    assert result["score"] < 100
    categories = finding_categories(result)
    assert {"command", "pressure", "confrontational"} <= categories
    # "!" alone is not flagged as emotional; repeated punctuation is.
    assert "emotional" not in categories
    assert "emotional" in finding_categories(service.check("fix this!!!"))
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["tone"]["status"] == "attention"


def test_forbidden_claim_phrases_are_flagged() -> None:
    for phrase in (
        "I'll take this",
        "Please assign me",
        "You should refactor this",
        "This must be changed",
    ):
        result = service.check(phrase)
        assert result["verdict"] == "block", phrase
        assert result["summary"]["errors"] >= 1, phrase


def test_chinese_command_phrases_are_flagged() -> None:
    result = service.check("你应该马上修改这个问题，请把这个问题分配给我")
    assert result["verdict"] == "block"
    assert {"cmd-zh-should", "cmd-zh-assign"} <= finding_ids(result)


def test_findings_report_accurate_line_and_column() -> None:
    text = "Thanks for your patience.\nCould you fix this when possible?"
    result = service.check(text)
    finding = next(f for f in result["findings"] if f["rule_id"] == "cmd-fix-this")
    assert finding["line"] == 2
    assert finding["column"] == text.split("\n")[1].index("fix this") + 1
    assert finding["matched"] == "fix this"


def test_sensitive_information_is_flagged_as_attention() -> None:
    # Assemble the synthetic token at runtime so secret scanners do not flag
    # this test fixture as a leaked credential.
    fake_token = "ghp_" + "a" * 36
    text = (
        f"The token is {fake_token} at "
        "C:\\Users\\somebody\\secret\\file.py, mail me at someone@example.com."
    )
    result = service.check(text)
    categories = finding_categories(result)
    assert "sensitive" in categories
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["format"]["status"] == "attention"
    warning_or_error = [f for f in result["findings"] if f["category"] == "sensitive"]
    assert warning_or_error


def test_certainty_language_is_flagged_without_blocking() -> None:
    text = (
        "Thanks! I am sure this always fails and nobody could ever use it. "
        "If I may be missing something, please let me know."
    )
    result = service.check(text)
    assert "certainty" in finding_categories(result)
    assert all(f["category"] == "certainty" for f in result["findings"])
    assert result["verdict"] in {"review", "clear"}
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["facts"]["status"] == "attention"


def test_extracts_mentions_links_and_references() -> None:
    text = (
        "Thanks @alice and @bob, cc @alice. See "
        "https://github.com/vllm-project/vllm/issues/74917 and src/file.py:42."
    )
    result = service.check(text)
    assert result["mentions"] == ["alice", "bob"]
    assert any("issues/74917" in link for link in result["links"])
    assert any("src/file.py:42" in ref for ref in result["references"])
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["audience"]["status"] == "manual"


def test_many_mentions_triggers_audience_suggestion() -> None:
    text = "Thanks @a @b @c @d, could you take a look if convenient?"
    result = service.check(text)
    assert any(item["type"] == "audience" for item in result["suggestions"])


def test_pr_without_ai_disclosure_is_review_and_suggests_disclosure() -> None:
    text = (
        "Thanks for the review! This change adds element-by-element streaming for "
        "array-typed tool arguments in parser_engine.py:120. If I may be missing "
        "something, please let me know."
    )
    result = service.check(text, kind="pr")
    assert result["verdict"] == "review"
    assert any(item["type"] == "disclosure" for item in result["suggestions"])
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["ai_disclosure"]["status"] == "attention"

    disclosed = text + "\n\nAI-assisted drafting; reviewed and verified by me."
    result_disclosed = service.check(disclosed, kind="pr")
    checklist = {item["key"]: item for item in result_disclosed["checklist"]}
    assert checklist["ai_disclosure"]["status"] == "pass"
    assert not any(
        item["type"] == "disclosure" for item in result_disclosed["suggestions"]
    )


def test_long_text_without_hedging_or_refs_gets_suggestions() -> None:
    text = (
        "Hello team, I have looked into the parser engine implementation in detail "
        "and prepared a complete plan that covers every part of the streaming "
        "pipeline for array arguments without any remaining ambiguity or risk at all."
    )
    result = service.check(text)
    types = {item["type"] for item in result["suggestions"]}
    assert "tone" in types
    assert "hedging" in types
    checklist = {item["key"]: item for item in result["checklist"]}
    assert checklist["basis"]["status"] == "attention"
    assert result["verdict"] == "review"


def test_findings_are_capped_and_deduplicated() -> None:
    text = "\n".join("fix this" for _ in range(120))
    result = service.check(text)
    assert len(result["findings"]) <= 80
    keys = [(f["rule_id"], f["line"], f["column"]) for f in result["findings"]]
    assert len(keys) == len(set(keys))
    assert result["verdict"] == "block"


def test_categories_metadata_present() -> None:
    result = service.check("hello")
    assert set(result["categories"]) == {
        "command",
        "pressure",
        "confrontational",
        "emotional",
        "certainty",
        "sensitive",
    }
    for meta in result["categories"].values():
        assert meta["label"] and meta["short"] and meta["description"]
