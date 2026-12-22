from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

CATEGORY_META: dict[str, dict[str, str]] = {
    "command": {
        "label": "命令 / 强硬",
        "short": "强硬式表达",
        "description": "命令、指派或替他人做决定的措辞，容易让社区沟通显得有压迫感。",
    },
    "pressure": {
        "label": "催促 / 施压",
        "short": "催促式表达",
        "description": "催促回复、合并或表达等待不满，容易给维护者带来压力。",
    },
    "confrontational": {
        "label": "对抗 / 否定",
        "short": "对抗式表达",
        "description": "纠正、否定、反问或带评判意味的表达，容易引发对立。",
    },
    "emotional": {
        "label": "情绪化",
        "short": "情绪化表达",
        "description": "强烈情绪标点或负面评价词，不适合出现在公开社区文字中。",
    },
    "certainty": {
        "label": "过度断言",
        "short": "绝对化断言",
        "description": "未留余地的断言；建议区分事实与推断，并保留被指正的空间。",
    },
    "sensitive": {
        "label": "敏感信息",
        "short": "本地路径 / 凭据 / 隐私",
        "description": "可能包含本地路径、密钥、令牌、邮箱或手机号等不应公开的信息。",
    },
}


@dataclass(frozen=True)
class Rule:
    id: str
    category: str
    severity: str
    pattern: re.Pattern[str]
    message: str
    suggestion: str


def _rule(
    rule_id: str,
    category: str,
    severity: str,
    pattern: str,
    message: str,
    suggestion: str,
    *,
    flags: int = re.IGNORECASE,
) -> Rule:
    return Rule(
        id=rule_id,
        category=category,
        severity=severity,
        pattern=re.compile(pattern, flags),
        message=message,
        suggestion=suggestion,
    )


_RULES: list[Rule] = [
    # ── command / 强硬式 ──────────────────────────────────────────────
    _rule(
        "cmd-ill-take",
        "command",
        "error",
        r"\bI['’]ll take (?:this|it)\b",
        "「I'll take this」属于命令/宣告式认领，流程红线明确列为禁止表达。",
        "改为商量式询问，例如：If not, I'd be glad to help move this forward, if that's okay with you and the maintainers.",
    ),
    _rule(
        "cmd-taking-over",
        "command",
        "error",
        r"\bI(?:['’]m| am) taking (?:this|it|over)\b",
        "直接宣告接手容易显得强硬或无视他人。",
        "先确认是否已有人在做，再表达愿意协助，把决定留给对方与维护者。",
    ),
    _rule(
        "cmd-assign-me",
        "command",
        "error",
        r"\b(?:Please\s+)?assign\s+(?:me\b|(?:this|it)\s+to\s+me\b)",
        "要求指派（Please assign me）是流程明确禁止的命令式表达。",
        "改为：I'd be glad to help move this forward, if that's okay with you and the maintainers.",
    ),
    _rule(
        "cmd-you-should",
        "command",
        "error",
        r"\b(?:You|Maintainers?) (?:should|must|need to|have to)\b",
        "「You should / must」带有命令和评判意味。",
        "改为陈述自己的理解或提出商量式建议：I may be missing something, but would it make sense to ...?",
    ),
    _rule(
        "cmd-this-must",
        "command",
        "error",
        r"\bThis (?:must|has to) be\b",
        "「This must be」过于强硬，容易显得在替维护者做决定。",
        "改为：I think this might need to be ..., if that sounds right to you.",
    ),
    _rule(
        "cmd-fix-this",
        "command",
        "error",
        r"\b(?:Please )?fix (?:this|it)\b",
        "「Fix this」是命令式表达，不符合谦虚克制的红线。",
        "改为描述问题与复现步骤，并询问是否方便看看：Would you happen to know ...?",
    ),
    _rule(
        "cmd-do-now",
        "command",
        "error",
        r"\b(?:Do|Handle) (?:this|it) now\b",
        "「Do it now」属于命令与施压表达。",
        "删除命令式措辞，改为说明情况并询问对方意愿。",
    ),
    _rule(
        "cmd-zh-assign",
        "command",
        "error",
        r"(?:请)?(?:把(?:这个|它|该 ?issue)?.{0,8})?(?:分配|指派)给我",
        "中文「分配/指派给我」属于命令/宣告式认领。",
        "改为商量式询问，并先确认是否已有人在做。",
        flags=0,
    ),
    _rule(
        "cmd-zh-should",
        "command",
        "error",
        r"(?:你|您)(?:应该|必须|得)(?!到)",
        "中文「你应该/必须」带有命令意味。",
        "改为表达自己的理解并留有余地，例如「我可能理解有误，是否可以考虑……」。",
        flags=0,
    ),
    _rule(
        "cmd-zh-imperative",
        "command",
        "error",
        r"(?:必须|务必)(?:马上|立刻)?(?:修改|修复|合并|关闭|处理|回复)|(?:立刻|马上|赶紧)(?:修改|修复|合并|关闭|处理|回复)",
        "中文命令式要求（必须/立刻……）容易给维护者带来压力。",
        "改为询问或建议，并说明愿意配合调整。",
        flags=0,
    ),
    _rule(
        "cmd-zh-let-me",
        "command",
        "error",
        r"(?:交给|让)我来(?:做|处理|改|修)",
        "中文「交给我来做」属于宣告式接手，未先确认是否有人在做。",
        "先礼貌询问是否已有人在做，再表达愿意协助。",
        flags=0,
    ),
    # ── pressure / 催促施压 ───────────────────────────────────────────
    _rule(
        "pressure-asap",
        "pressure",
        "error",
        r"\bASAP\b",
        "「ASAP」是流程明确禁止的催促/施压表达。",
        "删除 ASAP；如确有需要，使用：Gentle bump when convenient — no rush at all.",
    ),
    _rule(
        "pressure-any-update",
        "pressure",
        "warning",
        r"\bany updates?\??\b",
        "「Any update?」若短时间内重复会被视为催促；流程将其列为催促使表达。",
        "非必要不追问；若确需跟进，使用一次温和的：Gentle bump when convenient — no rush at all.",
    ),
    _rule(
        "pressure-still-waiting",
        "pressure",
        "error",
        r"\bstill waiting\b",
        "「Still waiting」表达等待不满，容易给维护者施压。",
        "删除抱怨式措辞；如需跟进，保持简短礼貌并说明不着急。",
    ),
    _rule(
        "pressure-why-not",
        "pressure",
        "error",
        r"\bwhy (?:hasn['’]t|haven['’]t|isn['’]t|won['’]t|don['’]t|didn['’]t)\b",
        "「Why hasn't / Why don't」带有质问和施压意味。",
        "改为询问是否有需要补充的信息，并尊重维护者的节奏。",
    ),
    _rule(
        "pressure-hurry",
        "pressure",
        "error",
        r"\b(?:please )?(?:hurry(?: up)?|rush)\b",
        "「hurry / rush」属于催促表达。",
        "删除催促词；如确需确认时间，可以礼貌询问是否有大致预期，并说明不着急。",
    ),
    _rule(
        "pressure-zh-why",
        "pressure",
        "error",
        r"怎么还没|为什么还没|(?:麻烦)?催一下|抓紧(?:时间)?|等不及|还没(?:回复|处理|合并)|(?:都|已经)多久了|麻烦快点",
        "中文催促或质问表达（怎么还没/催一下/等不及等）会给对方压力。",
        "删除催促语气；如需跟进，使用「方便时再看一下即可，不着急，谢谢」。",
        flags=0,
    ),
    _rule(
        "pressure-zh-rush",
        "pressure",
        "warning",
        r"尽快(?:回复|处理|合并|看看|确认)|请尽快",
        "「请尽快」在社区沟通中可能带来催促感。",
        "改为「如果方便的话，麻烦有空时看一下；不着急」。",
        flags=0,
    ),
    # ── confrontational / 对抗否定 ────────────────────────────────────
    _rule(
        "conf-actually",
        "confrontational",
        "warning",
        r"(?:^|[.!?]\s+)(Actually)\b",
        "「Actually...」带纠正意味，流程红线将其列为对抗/否定式表达。",
        "改为先复述对方观点再提问：If I understand correctly, you're saying ... Could you help me understand ...?",
    ),
    _rule(
        "conf-thats-wrong",
        "confrontational",
        "error",
        r"\bThat['’]s (?:wrong|incorrect|false|not right)\b",
        "「That's wrong」过于直接否定，容易引发对立。",
        "先确认对方依据并表达自己的不确定：I may be missing something — could you help me understand ...?",
    ),
    _rule(
        "conf-youre-wrong",
        "confrontational",
        "error",
        r"\bYou(?:['’]re| are) wrong\b",
        "直接说对方错了会让人感到被攻击。",
        "对事不对人，先复述并请教具体依据，必要时再陈述自己的理解。",
    ),
    _rule(
        "conf-you-missed",
        "confrontational",
        "error",
        r"\bYou (?:misunderstand|missed|failed to|clearly didn['’]t)\b",
        "「You misunderstand / missed」带有指责和贬低意味。",
        "改为：I may not have explained clearly, or I may be missing something ...",
    ),
    _rule(
        "conf-obviously",
        "confrontational",
        "warning",
        r"\b(?:obviously|clearly|of course)\b",
        "「obviously / clearly / of course」可能显得居高临下或否定对方理解。",
        "删除这些词，直接陈述事实与依据，并留出讨论空间。",
    ),
    _rule(
        "conf-no-offense",
        "confrontational",
        "error",
        r"\bno offense\b",
        "「No offense, but...」被流程明确列为禁止的对抗表达。",
        "删除该短语，改为对事不对人的具体陈述与提问。",
    ),
    _rule(
        "conf-harsh-words",
        "confrontational",
        "error",
        r"\b(?:nonsense|ridiculous|absurd|how could you|not even wrong)\b",
        "贬低或否定性措辞（nonsense / ridiculous / absurd 等）会引发冲突。",
        "删除评判性词语，只说明事实、复现步骤或自己的疑问。",
    ),
    _rule(
        "conf-zh",
        "confrontational",
        "error",
        r"你错了|你说错了|这(?:明显|显然|完全)不对|明明(?:不|是)|别误会|恕我直言|说白了|不就是|难道(?:你|不是)|凭什么|搞笑|可笑|荒谬|无语|呵呵",
        "中文对抗/否定/讽刺表达（你错了、显然不对、呵呵等）容易引发冲突。",
        "先复述对方观点，再谦逊提问；对事不对人，必要时暂停公开回复交由人工决定。",
        flags=0,
    ),
    # ── emotional / 情绪化 ────────────────────────────────────────────
    _rule(
        "emo-punctuation",
        "emotional",
        "warning",
        r"[!！]{2,}|[?？]{2,}|[?？!！]{3,}",
        "连续感叹号/问号会显得情绪化或质问。",
        "改为一个平实的句号或问号，删除多余标点。",
        flags=0,
    ),
    _rule(
        "emo-negative",
        "emotional",
        "warning",
        r"\b(?:unacceptable|outrageous|disgusting|shameful|infuriating)\b",
        "强烈负面评价词不适合公开社区沟通。",
        "聚焦事实、影响与可复现步骤，删除情绪化评价。",
    ),
    _rule(
        "emo-zh",
        "emotional",
        "warning",
        r"太过分|无法接受|离谱|荒唐|简直(?:不可理喻|无语)?|气死|忍无可忍|真是服了|什么玩意",
        "中文情绪化表达可能让讨论升温。",
        "如确有分歧，先暂停公开回复，由人工按冲突处理预案决定是否以及如何回应。",
        flags=0,
    ),
    # ── certainty / 过度断言 ──────────────────────────────────────────
    _rule(
        "certainty-en",
        "certainty",
        "warning",
        r"\b(?:definitely|certainly|guaranteed|without (?:a )?doubt|100%)\b|\bI(?:['’]m| am) sure\b|\bit['’]s obvious\b",
        "绝对化断言没有给对方留出指正空间，也可能夸大未验证的结论。",
        "改为留有余地的表达，例如：I believe / As far as I can tell / I may be missing something.",
    ),
    _rule(
        "certainty-zh",
        "certainty",
        "warning",
        r"(?:肯定|绝对|必然|一定)(?:是|能|会|可以|没问题|不会)|100%|保证(?:不会|能|可以)|毫无疑问|显而易见",
        "中文绝对化断言可能过度承诺或显得武断。",
        "改为「据我目前理解」「可能」「如果我没理解错」等留有余地的表达，并区分事实与推断。",
        flags=0,
    ),
    # ── sensitive / 敏感信息 ──────────────────────────────────────────
    _rule(
        "sensitive-win-path",
        "sensitive",
        "error",
        r"[A-Za-z]:\\(?:[^\s`\"'<>|]+\\?)+",
        "检测到疑似 Windows 本地路径，可能泄露本机目录或用户名。",
        "发布前删除本地路径，或用仓库相对路径、`file:line` 代替。",
        flags=0,
    ),
    _rule(
        "sensitive-unix-path",
        "sensitive",
        "error",
        r"/(?:Users|home)/[A-Za-z0-9._-]+(?:/[^\s`\"'<>]*)?",
        "检测到疑似本机用户目录路径，可能泄露用户名或目录结构。",
        "发布前删除本地路径，改用仓库相对路径。",
        flags=0,
    ),
    _rule(
        "sensitive-token",
        "sensitive",
        "error",
        r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}\b|\bsk-[A-Za-z0-9_-]{16,}\b|\bAKIA[0-9A-Z]{16}\b|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----",
        "检测到疑似访问令牌、API Key 或私钥。",
        "立即删除；若密钥已泄露，请尽快轮换。不要在公开文字中保留任何凭据。",
        flags=0,
    ),
    _rule(
        "sensitive-url-cred",
        "sensitive",
        "error",
        r"https?://[^\s/@]+:[^\s/@]+@",
        "URL 中包含疑似用户名/密码凭据。",
        "删除凭据部分；如已泄露请轮换。",
        flags=0,
    ),
    _rule(
        "sensitive-email",
        "sensitive",
        "warning",
        r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b",
        "检测到疑似邮箱地址，可能属于个人隐私信息。",
        "确认是否已获得对方同意公开；否则删除或打码。",
    ),
    _rule(
        "sensitive-phone",
        "sensitive",
        "warning",
        r"(?<!\d)1[3-9]\d{9}(?!\d)",
        "检测到疑似中国大陆手机号，属于个人隐私信息。",
        "确认是否确需公开；否则删除或打码。",
        flags=0,
    ),
]

_MENTION_RE = re.compile(r"(?<![\w/])@([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))")
_LINK_RE = re.compile(r"https?://[^\s<>()]+")
_REF_RE = re.compile(r"(?:file:line|[\w./-]+\.(?:py|md|json|ya?ml|toml|ts|tsx):\d+|#\d+)")
_THANKS_RE = re.compile(
    r"\b(?:thanks|thank you|appreciate|grateful)\b|感谢|谢谢|辛苦", re.IGNORECASE
)
_HEDGE_RE = re.compile(
    r"\b(?:if|would|could|happy to|please let me know|i may|i think|i believe|i['’]m not sure|not sure|i might|when convenient|no rush)\b|如果|方便的话|可能|欢迎|请指教|不确定|也许|或许|是否可以|不知|不着急",
    re.IGNORECASE,
)
_AI_DISCLOSURE_RE = re.compile(
    r"\bAI(?:[- ]assisted)?\b|Co-authored-by|generated with|drafted with|AI 辅助|人工智能", re.IGNORECASE
)
_CONFLICT_CATEGORIES = {"command", "pressure", "confrontational", "emotional"}


class LanguageService:
    """Heuristic red-line language check.

    This is an assistant for the human reviewer, never a replacement. It does
    not publish anything and cannot judge truthfulness or whether every claim
    has been verified.
    """

    def check(self, text: str, kind: str | None = None) -> dict[str, Any]:
        text = text or ""
        findings: list[dict[str, Any]] = []
        seen: set[tuple[str, int]] = set()
        for rule in _RULES:
            for match in rule.pattern.finditer(text):
                raw = match.group(0)
                leading = len(raw) - len(raw.lstrip())
                start = match.start() + leading
                matched = raw.strip()
                if not matched:
                    continue
                key = (rule.id, start)
                if key in seen:
                    continue
                seen.add(key)
                line, column = self._position(text, start)
                findings.append(
                    {
                        "rule_id": rule.id,
                        "category": rule.category,
                        "category_label": CATEGORY_META[rule.category]["label"],
                        "severity": rule.severity,
                        "matched": matched[:120],
                        "message": rule.message,
                        "suggestion": rule.suggestion,
                        "line": line,
                        "column": column,
                    }
                )
        severity_order = {"error": 0, "warning": 1, "info": 2}
        findings.sort(key=lambda f: (f["line"], f["column"], severity_order.get(f["severity"], 9)))
        findings = findings[:80]

        error_count = sum(1 for f in findings if f["severity"] == "error")
        warning_count = sum(1 for f in findings if f["severity"] == "warning")
        info_count = sum(1 for f in findings if f["severity"] == "info")

        mentions = list(
            dict.fromkeys(_MENTION_RE.findall(text))
        )
        links = list(dict.fromkeys(_LINK_RE.findall(text)))[:12]
        refs = list(dict.fromkeys(_REF_RE.findall(text)))[:12]

        suggestions: list[dict[str, str]] = []
        has_conflict = any(f["category"] in _CONFLICT_CATEGORIES for f in findings)
        if text.strip():
            if len(text.strip()) > 40 and not _THANKS_RE.search(text):
                suggestions.append(
                    {
                        "type": "tone",
                        "message": "草稿中未检测到感谢用语；如语境合适，可以先感谢或致意（如 Thanks / 感谢）。",
                    }
                )
            if len(text.strip()) > 80 and not _HEDGE_RE.search(text):
                suggestions.append(
                    {
                        "type": "hedging",
                        "message": "草稿中未检测到留有余地的表达；可考虑加入 If I may be missing something / 如果方便的话 / 欢迎指正 等措辞。",
                    }
                )
        if len(mentions) >= 4:
            suggestions.append(
                {
                    "type": "audience",
                    "message": f"草稿共 @ 了 {len(mentions)} 人，请确认每位都是必要受众；流程红线要求不 @ 无关人员。",
                }
            )
        if kind == "pr" and text.strip() and not _AI_DISCLOSURE_RE.search(text):
            suggestions.append(
                {
                    "type": "disclosure",
                    "message": "PR 描述中未检测到 AI 辅助披露（如 AI-assisted / Co-authored-by）；vLLM 要求如实披露。",
                }
            )

        checklist = self._build_checklist(
            text=text,
            findings=findings,
            suggestions=suggestions,
            mentions=mentions,
            links=links,
            refs=refs,
            kind=kind,
            has_conflict=has_conflict,
        )
        attention_count = sum(1 for item in checklist if item["status"] == "attention")
        score = max(0, min(100, 100 - 20 * error_count - 8 * warning_count))
        if not text.strip():
            # Empty drafts are not "clear": there is nothing for a human to review yet.
            verdict = "review"
        elif error_count:
            verdict = "block"
        elif warning_count or attention_count or any(
            s["type"] in {"tone", "hedging", "audience", "disclosure"} for s in suggestions
        ):
            verdict = "review"
        else:
            verdict = "clear"

        return {
            "text_length": len(text),
            "verdict": verdict,
            "score": score,
            "summary": {
                "errors": error_count,
                "warnings": warning_count,
                "infos": info_count,
                "mentions": len(mentions),
                "links": len(links),
            },
            "findings": findings,
            "mentions": mentions,
            "links": links,
            "references": refs,
            "suggestions": suggestions,
            "checklist": checklist,
            "categories": CATEGORY_META,
            "manual_review_required": True,
            "disclaimer": (
                "自动红线检查仅作为人工逐字审核的辅助，可能漏检或误报，不能替代人工判断；"
                "本应用不会自动发布到 GitHub。"
            ),
        }

    @staticmethod
    def _position(text: str, index: int) -> tuple[int, int]:
        line = text.count("\n", 0, index) + 1
        last_newline = text.rfind("\n", 0, index)
        column = index - last_newline
        return line, column

    @staticmethod
    def _build_checklist(
        *,
        text: str,
        findings: list[dict[str, Any]],
        suggestions: list[dict[str, str]],
        mentions: list[str],
        links: list[str],
        refs: list[str],
        kind: str | None,
        has_conflict: bool,
    ) -> list[dict[str, str]]:
        conflict_findings = [
            f for f in findings if f["category"] in _CONFLICT_CATEGORIES
        ]
        certainty_findings = [f for f in findings if f["category"] == "certainty"]
        sensitive_findings = [f for f in findings if f["category"] == "sensitive"]
        suggestion_types = {s["type"] for s in suggestions}

        if not text.strip():
            tone_status, tone_detail = "manual", "尚未填写正文。"
        elif conflict_findings:
            tone_status = "attention"
            tone_detail = (
                f"发现 {len(conflict_findings)} 处命令/催促/对抗/情绪化风险表达，请逐条复核并改写。"
            )
        else:
            tone_status = "pass"
            tone_detail = "未检测到命令、催促、对抗或情绪化表达；仍请人工通读确认语气谦虚克制。"

        if mentions:
            audience_status = "manual"
            audience_detail = (
                "检测到 @ 提及：" + "、".join(f"@{m}" for m in mentions) + "；请确认对象准确且必要。"
            )
        else:
            audience_status = "pass"
            audience_detail = "未检测到 @ 提及；如无需 @ 任何人可通过。"

        if certainty_findings:
            facts_status = "attention"
            facts_detail = (
                f"发现 {len(certainty_findings)} 处绝对化/过度断言；请确认区分事实、推断与未验证项。"
            )
        else:
            facts_status = "manual"
            facts_detail = "自动检查无法判断内容是否真实；请人工确认已读/已运行的陈述与实际一致。"

        if refs or links:
            basis_status = "manual"
            basis_detail = (
                f"检测到 {len(links)} 个链接、{len(refs)} 处引用/编号；请确认关键结论有 file:line、链接或命令输出依据。"
            )
        elif len(text.strip()) >= 120:
            basis_status = "attention"
            basis_detail = "未检测到链接、file:line 或 issue 编号；请确认关键结论是否已有可核对依据。"
        else:
            basis_status = "manual"
            basis_detail = "请确认关键事实陈述有依据，并区分事实与推断。"

        scope_status = "manual"
        scope_detail = "请确认只说已确认的范围与承诺，没有过度承诺时间或结果。"

        if _AI_DISCLOSURE_RE.search(text):
            disclosure_status = "pass"
            disclosure_detail = "检测到 AI 辅助披露内容；请确认披露真实、完整，且人工已审查全部内容。"
        elif kind == "pr":
            disclosure_status = "attention"
            disclosure_detail = "PR 描述中未检测到 AI 辅助披露；请按要求补充披露与 Co-authored-by。"
        else:
            disclosure_status = "manual"
            disclosure_detail = "如适用，请确认已如实披露 AI 辅助；未使用或无需披露也请人工确认。"

        if sensitive_findings:
            format_status = "attention"
            format_detail = "检测到敏感信息风险，请先删除本地路径、凭据或隐私信息再发布。"
        else:
            format_status = "pass"
            format_detail = (
                f"未检测到本地路径/凭据/隐私信息；链接 {len(links)} 个；请人工检查 Markdown 格式与链接正确性。"
            )

        return [
            {
                "key": "tone",
                "label": "红线语气",
                "status": tone_status,
                "detail": tone_detail,
            },
            {
                "key": "audience",
                "label": "受众",
                "status": audience_status,
                "detail": audience_detail,
            },
            {
                "key": "facts",
                "label": "事实",
                "status": facts_status,
                "detail": facts_detail,
            },
            {
                "key": "basis",
                "label": "依据",
                "status": basis_status,
                "detail": basis_detail,
            },
            {
                "key": "scope",
                "label": "范围",
                "status": scope_status,
                "detail": scope_detail,
            },
            {
                "key": "ai_disclosure",
                "label": "AI 披露",
                "status": disclosure_status,
                "detail": disclosure_detail,
            },
            {
                "key": "format",
                "label": "链接与格式 / 敏感信息",
                "status": format_status,
                "detail": format_detail,
            },
            {
                "key": "human_review",
                "label": "人工审核",
                "status": "manual",
                "detail": "必须由人工逐字审核最终文本，并明确说「可以发布」后方可发布；本应用不执行发布。",
            },
            {
                "key": "archive",
                "label": "归档",
                "status": "manual",
                "detail": "发布前保存草稿与 SHA-256，发布后立即归档上游原文与中文翻译；归档由人工流程完成。",
            },
        ]
