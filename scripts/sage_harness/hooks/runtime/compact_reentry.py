"""compact_reentry — 컨텍스트 압축 직후 모델에 넣을 재진입 문맥.

압축 시점은 호스트에 맡긴다. 사용자 `/compact` 또는 자동 압축 후 호스트가 보내는
`SessionStart`(source `compact`)에 짧은 복구 안내를 제공하며 압축을 직접 요청하지 않는다.

원칙은 하나다. **압축 요약을 믿지 않고 문서에서 다시 읽은 것이 상태를 정한다.** 그래서 이 글은
상태 자체가 아니라 상태가 있는 곳(사이클·snapshot·briefing 을 만드는 명령·루프 run)을 가리킨다.

- 엔진(`sage` 패키지)을 import 하지 않는다. 설치본 hook 트리에서 단독으로 돈다. 그래서 briefing 을
  만드는 `sage context restore` 를 여기서 실행하지 않고 명령을 알려 준다.
- 사이클이 모호하면 고르지 않는다. 엉뚱한 사이클의 briefing 을 넣는 것은 아무것도 안 넣는 것보다
  나쁘다.
- 실패를 삼키지 않는다. 각 항목이 실패하면 그 사유를 그 자리에 적는다.
- 크기는 UTF-8 2048 바이트 이하다(codex 의 문맥 주입 한도 아래).
"""
import json
import os
import re
import shlex
import stat
import unicodedata

import cycle_binding
import cycle_state
import loop_audit

try:  # 설치본은 flat import, 엔진 체크아웃 테스트는 패키지 import 로 올 수 있다
    from . import i18n as _i18n
except ImportError:
    import i18n as _i18n

MAX_BYTES = 2048
_SNAPSHOT_NAME = re.compile(r"^(?P<phase>[0-9A-Za-z_-]+?)-ctx-[0-9a-f]+\.json$")
_RUN_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,159}$")


def _safe_stem(value):
    stem = cycle_binding.normalize_stem(value)
    if stem is None or any(unicodedata.category(ch) in ("Cc", "Cf", "Zl", "Zp") for ch in stem):
        raise ValueError("invalid cycle identifier")
    return stem


def failure_notice(root=None, language=None):
    """Fixed, field-free fallback; retain the conversation language on overflow."""
    if language is None:
        try:
            language = _i18n.context.resolve(root or os.curdir)[0]
        except Exception:  # noqa: BLE001
            language = _i18n.DEFAULT_LANGUAGE
    return _i18n.tr(language, "hook.compact.incomplete")


def snapshot_paths(root, stem):
    """List managed candidates without making a recovery decision in the hook."""
    cursor = os.path.realpath(root)
    for part in (".sage", "context", "snapshots", _safe_stem(stem)):
        cursor = os.path.join(cursor, part)
        try:
            info = os.lstat(cursor)
        except FileNotFoundError:
            return []
        if (stat.S_ISLNK(info.st_mode)
                or getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT):
            raise ValueError("unsafe snapshot directory")
        if not stat.S_ISDIR(info.st_mode):
            raise ValueError("snapshot storage is not a directory")
    paths = []
    with os.scandir(cursor) as entries:
        for entry in entries:
            if not entry.name.endswith(".json"):
                continue
            if not entry.is_file(follow_symlinks=False):
                raise ValueError("unsafe snapshot entry")
            if not _SNAPSHOT_NAME.fullmatch(entry.name):
                raise ValueError("invalid snapshot filename")
            paths.append(entry.path)
            if len(paths) > 512:
                raise ValueError("too many context snapshots for automatic recovery")
    return sorted(paths)


def _open_runs(records):
    return loop_audit._live_review_opens(records)


def _declaration_problem(error):
    """`read_declaration` 진단(언어 중립 code+arguments) → 한 줄. 부재와 손상을 섞지 않는다."""
    if isinstance(error, dict):
        code = error.get("code") or "cycle_state.unknown"
        arguments = error.get("arguments") or {}
        detail = arguments.get("error_type") if isinstance(arguments, dict) else None
        return f"{code}" + (f" ({detail})" if detail else "")
    return str(error)[:200]


def _cycle_choice(root, environ, records, problems, *, open_runs=None):
    """(stem 또는 None, 모호할 때의 값 목록). 게이트와 같은 env > 파일 해석에 열린 run 을 대조한다.

    선언 파일이 깨졌으면 `problems` 에 적는다 — 「선언 없음」으로 보이면 손상이 묻힌다.
    """
    raw_env = environ.get("SAGE_CYCLE_STEM")
    env_stem = _safe_stem(raw_env) if raw_env else ""
    file_stem, error = cycle_state.read_declaration(root)
    if error:
        problems.append(_declaration_problem(error))
        return None, []
    if file_stem:
        file_stem = _safe_stem(file_stem)
    if open_runs is None:
        open_runs = _open_runs(records)
    run_stems = sorted({_safe_stem(r.get("cycle_stem")) for r in open_runs
                        if isinstance(r.get("cycle_stem"), str) and r.get("cycle_stem")})
    values = []
    if env_stem:
        values.append(("env", env_stem))
    if file_stem:
        values.append(("file", file_stem))
    values += [("run", stem) for stem in run_stems]
    distinct = {value for _origin, value in values}
    if len(distinct) > 1:
        return None, values
    if not distinct:
        return None, []
    stem = distinct.pop()
    origin = "env" if env_stem else ("file" if file_stem else "run")
    return (stem, origin), []


def _review_cfg(profile):
    pdca = profile.get("pdca") if isinstance(profile, dict) else None
    cfg = pdca.get("review_loop") if isinstance(pdca, dict) else None
    return cfg if isinstance(cfg, dict) else {}


def _loop_lines(language, records, stem, profile):
    lines = []
    cfg = _review_cfg(profile)
    for opened in _open_runs(records):
        if opened.get("cycle_stem") != stem:
            continue
        rid = opened.get("run_id")
        if not isinstance(rid, str) or not _RUN_ID.fullmatch(rid):
            raise ValueError("invalid review run identifier")
        rounds = [r for r in records if r.get("event") == "round" and r.get("run_id") == rid]
        state = loop_audit.run_cycle_state(records, rid)
        # `next` 와 같은 판정이다. 상한 도달만 보면 예산·아키텍처 STOP 을 ASK 로 보여 준다.
        verdict = loop_audit.loop_verdict(records, rid, cfg, opened.get("risk"))
        if verdict["action"] == "ASK" and verdict["reason"] == loop_audit.CRITICAL_P2_REASON:
            pending = (verdict.get("critical") or {}).get("pending") or []
            waiting = _i18n.tr(language, "hook.compact.ask_critical_p2",
                               findings=", ".join(pending) or "-")
        elif verdict["action"] == "ASK":
            waiting = _i18n.tr(language, "hook.compact.ask_cycle_cap")
        elif verdict["action"] == "STOP":
            waiting = _i18n.tr(language, "hook.compact.wait_stop", reason=verdict["reason"])
        else:
            waiting = _i18n.tr(language, "hook.compact.ask_none")
        lines.append(_i18n.tr(language, "hook.compact.loop", run_id=rid, rounds=len(rounds),
                         cycle_rounds=(state or {}).get("rounds", "-"),
                         cap=(state or {}).get("cap", "-"), waiting=waiting))
    return lines or [_i18n.tr(language, "hook.compact.loop_none")]


def _guarded(language, label, build):
    try:
        return build()
    except Exception as exc:  # noqa: BLE001 - 한 항목의 실패가 문맥 전체를 지우면 안 된다
        return [_i18n.tr(language, "hook.compact.item_failed", item=label,
                         error=f"{type(exc).__name__}: {str(exc)[:160]}")]


def _origin_label(language, origin):
    # key 를 조립하지 않는다 — catalog 사용 검사가 리터럴 key 만 센다.
    if origin == "env":
        return _i18n.tr(language, "hook.compact.origin_env")
    if origin == "file":
        return _i18n.tr(language, "hook.compact.origin_file")
    return _i18n.tr(language, "hook.compact.origin_run")


def build(root, profile=None, environ=None, language=None):
    """재진입 문맥 문자열. 예외를 밖으로 내지 않는다."""
    environ = os.environ if environ is None else environ
    if language is None:
        try:
            language = _i18n.context.resolve(root)[0]
        except Exception:  # noqa: BLE001
            language = _i18n.DEFAULT_LANGUAGE
    head = [_i18n.tr(language, "hook.compact.head"),
            _i18n.tr(language, "hook.compact.next")]
    tail = [_i18n.tr(language, "hook.compact.decisions_warning")]
    body = []
    audit_read_ok = True
    try:
        _state, records, issues = loop_audit._read_status_unlocked(loop_audit.audit_path(root))
        if issues:
            audit_read_ok = False
            body.append(_i18n.tr(language, "hook.compact.item_failed",
                            item=_i18n.tr(language, "hook.compact.label_loop"),
                            error="; ".join(str(i) for i in issues[:2])[:200]))
    except Exception as exc:  # noqa: BLE001
        audit_read_ok = False
        records = []
        body.append(_i18n.tr(language, "hook.compact.item_failed",
                        item=_i18n.tr(language, "hook.compact.label_loop"),
                        error=f"{type(exc).__name__}: {exc}"[:200]))
    declaration_problems = []
    try:
        choice, ambiguous = _cycle_choice(root, environ, records, declaration_problems)
    except Exception as exc:  # noqa: BLE001
        choice, ambiguous = None, []
        declaration_problems.append(f"{type(exc).__name__}: {exc}"[:200])
    for problem in declaration_problems:
        body.append(_i18n.tr(language, "hook.compact.item_failed",
                        item=_i18n.tr(language, "hook.compact.label_cycle"), error=problem))
    if ambiguous:
        listed = ", ".join(f"{origin}={json.dumps(value, ensure_ascii=False)}"
                           for origin, value in ambiguous)
        body.append(_i18n.tr(language, "hook.compact.cycle_ambiguous", values=listed))
    elif choice is None:
        if not declaration_problems:
            body.append(_i18n.tr(language, "hook.compact.cycle_none"))
    else:
        stem, origin = choice
        body.append(_i18n.tr(language, "hook.compact.cycle", stem=json.dumps(stem, ensure_ascii=False),
                        origin=_origin_label(language, origin)))
        def _snapshot_lines():
            if not audit_read_ok:
                return []
            if not snapshot_paths(root, stem):
                return [_i18n.tr(language, "hook.compact.snapshot_none")]
            return [_i18n.tr(language, "hook.compact.restore_active", stem=shlex.quote(stem))]
        body += _guarded(language, _i18n.tr(language, "hook.compact.label_snapshot"),
                         _snapshot_lines)
        if audit_read_ok:
            body += _guarded(language, _i18n.tr(language, "hook.compact.label_loop"),
                             lambda: _loop_lines(language, records, stem, profile))
        body.append(_i18n.tr(language, "hook.compact.ledger", stem=shlex.quote(stem)))
    return _fit(head, body, tail, language)


def _fit(head, body, tail, language):
    """Never truncate ASK/STOP or an executable argument; overflow is a fixed stop notice."""
    def _size(lines):
        return len("\n".join(lines).encode("utf-8"))
    lines = head + body + tail
    if _size(lines) <= MAX_BYTES:
        return "\n".join(lines)
    return failure_notice(language=language)
