#!/usr/bin/env bash
# test-verify-changes.sh — verify-changes.sh deterministic smoke tests
#
# Each behavioral case runs against a fresh temporary git repository through
# CODEX_PROJECT_ROOT, so local dirty worktree state cannot affect the result.
#
# EXIT: 0=all passed / 1=failures

set -uo pipefail

PROJECT_ROOT="${CODEX_PROJECT_ROOT:-$(git rev-parse --show-toplevel 2>/dev/null)}"
[ -z "$PROJECT_ROOT" ] && PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SCRIPT="$PROJECT_ROOT/scripts/verify-changes.sh"

pass=0
fail=0

record_pass() {
    echo "✅ $1"
    pass=$((pass + 1))
}

record_fail() {
    local name="$1" detail="$2" out="${3:-}"
    echo "❌ $name: $detail"
    [ -n "$out" ] && echo "   output: ${out:0:300}"
    fail=$((fail + 1))
}

check_exit() {
    local name="$1" exp="$2"; shift 2
    local out rc
    out=$("$@" 2>&1); rc=$?
    if [ "$rc" -eq "$exp" ]; then
        record_pass "$name"
    else
        record_fail "$name" "exit $rc (expected $exp)" "$out"
    fi
}

make_repo() {
    local dir="$1"
    mkdir -p "$dir/docs" "$dir/nodejs-frontend/static/js" "$dir/nodejs-frontend/static/scss"
    git -C "$dir" init -q
    git -C "$dir" config user.name "verify smoke"
    git -C "$dir" config user.email "verify-smoke@example.invalid"
    printf "# fixture\n" > "$dir/README.md"
    printf "console.log('base');\n" > "$dir/nodejs-frontend/static/js/app.js"
    printf ".base { color: #111; }\n" > "$dir/nodejs-frontend/static/scss/main.scss"
    git -C "$dir" add .
    local tree commit
    tree="$(git -C "$dir" write-tree)"
    commit="$(printf "initial fixture\n" | git -C "$dir" commit-tree "$tree")"
    git -C "$dir" update-ref refs/heads/main "$commit"
    git -C "$dir" symbolic-ref HEAD refs/heads/main
}

with_repo() {
    local name="$1"; shift
    local tmp
    tmp="$(mktemp -d "${TMPDIR:-/tmp}/verify-changes.XXXXXX")"
    make_repo "$tmp"
    "$@" "$tmp"
    local rc=$?
    rm -rf "$tmp"
    return "$rc"
}

case_no_changes() {
    local tmp="$1" out rc
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" 2>&1); rc=$?
    if [ "$rc" -eq 0 ] && echo "$out" | grep -q "Verification Evidence" && echo "$out" | grep -q "검증 대상 없음"; then
        record_pass "no_changes_exit0"
    else
        record_fail "no_changes_exit0" "exit $rc (expected 0 with evidence)" "$out"
    fi
}

case_docs_only() {
    local tmp="$1" out rc
    printf "\n문서 변경\n" >> "$tmp/docs/process.md"
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" 2>&1); rc=$?
    if [ "$rc" -eq 0 ] && echo "$out" | grep -q "PASS/N/A"; then
        record_pass "docs_settings_only_exit0"
    else
        record_fail "docs_settings_only_exit0" "exit $rc (expected 0 PASS/N/A)" "$out"
    fi
}

case_l1_force() {
    local tmp="$1" out rc
    printf "const answer = 42;\n" >> "$tmp/nodejs-frontend/static/js/app.js"
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" --level L1 2>&1); rc=$?
    if [ "$rc" -eq 0 ] || [ "$rc" -eq 3 ]; then
        record_pass "l1_force_exit0_or_degrade (exit $rc)"
    else
        record_fail "l1_force_exit0_or_degrade" "exit $rc (expected 0 or 3)" "$out"
    fi
}

case_commit_risk_advisory() {
    # 워킹트리에 있으나 미추적인 소스 파일 → COMMIT-RISK 경보(차단 아님, exit 0)
    local tmp="$1" out rc
    printf "console.log('orphan not committed');\n" > "$tmp/nodejs-frontend/static/js/orphan.js"
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" 2>&1); rc=$?
    if { [ "$rc" -eq 0 ] || [ "$rc" -eq 3 ]; } \
        && echo "$out" | grep -q "COMMIT-RISK" \
        && echo "$out" | grep -q "orphan.js"; then
        record_pass "commit_risk_advisory (exit $rc)"
    else
        record_fail "commit_risk_advisory" "exit $rc (expected 0/3 + COMMIT-RISK + orphan.js)" "$out"
    fi
}

# ── 1. Syntax check ────────────────────────────────────────────────────────
check_exit "syntax_ok" 0 bash -n "$SCRIPT"

# ── 2. Unknown argument → exit 1 ───────────────────────────────────────────
check_exit "unknown_arg_exits_1" 1 bash "$SCRIPT" --invalid-arg

# ── 3. Behavior in isolated repos ─────────────────────────────────────────
case_url_prefix_block() {
    # API_BASE_URL 뒤에 /chatforyou/api 중복 → 레벨 무관 BLOCK(exit 2)
    local tmp="$1" out rc
    printf "fetch(window.__CONFIG__.API_BASE_URL + '/chatforyou/api/turn/credential');\n" \
        >> "$tmp/nodejs-frontend/static/js/app.js"
    git -C "$tmp" add . >/dev/null 2>&1
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" 2>&1); rc=$?
    if [ "$rc" -eq 2 ] && echo "$out" | grep -q "url-prefix"; then
        record_pass "url_prefix_block (exit 2)"
    else
        record_fail "url_prefix_block" "exit $rc (expected 2 BLOCK + url-prefix)" "$out"
    fi
}

case_url_prefix_template_block() {
    # 템플릿 리터럴 형태의 prefix 중복 ${API_BASE_URL}/chatforyou/api → BLOCK(exit 2)
    local tmp="$1" out rc
    printf 'fetch(`${window.__CONFIG__.API_BASE_URL}/chatforyou/api/turn/credential`);\n' \
        >> "$tmp/nodejs-frontend/static/js/app.js"
    git -C "$tmp" add . >/dev/null 2>&1
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" 2>&1); rc=$?
    if [ "$rc" -eq 2 ] && echo "$out" | grep -q "url-prefix"; then
        record_pass "url_prefix_template_block (exit 2)"
    else
        record_fail "url_prefix_template_block" "exit $rc (expected 2 BLOCK + url-prefix)" "$out"
    fi
}

case_url_prefix_ok() {
    # 올바른 호출(리소스 경로만) → url-prefix PASS, 차단 없음
    local tmp="$1" out rc
    printf "fetch(window.__CONFIG__.API_BASE_URL + '/turn/credential');\n" \
        >> "$tmp/nodejs-frontend/static/js/app.js"
    git -C "$tmp" add . >/dev/null 2>&1
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" 2>&1); rc=$?
    if { [ "$rc" -eq 0 ] || [ "$rc" -eq 3 ]; } && ! echo "$out" | grep -q "url-prefix.*FAIL"; then
        record_pass "url_prefix_ok (exit $rc)"
    else
        record_fail "url_prefix_ok" "exit $rc (expected 0/3, no url-prefix FAIL)" "$out"
    fi
}

with_repo "no_changes_exit0" case_no_changes
with_repo "docs_settings_only_exit0" case_docs_only
with_repo "l1_force_exit0_or_degrade" case_l1_force
with_repo "commit_risk_advisory" case_commit_risk_advisory
with_repo "url_prefix_block" case_url_prefix_block
with_repo "url_prefix_template_block" case_url_prefix_template_block
with_repo "url_prefix_ok" case_url_prefix_ok

echo ""

# 삭제 증거 회귀: 모든 저장소/변형은 전용 임시 fixture 안에서만 만든다.
fixture_commit_tree() {
    local dir="$1" tree parent commit
    tree="$(git -C "$dir" write-tree)"
    parent="$(git -C "$dir" rev-parse --verify HEAD 2>/dev/null || true)"
    if [ -n "$parent" ]; then
        commit="$(printf 'fixture transition\n' | git -C "$dir" commit-tree "$tree" -p "$parent")"
    else
        commit="$(printf 'fixture initial\n' | git -C "$dir" commit-tree "$tree")"
    fi
    git -C "$dir" update-ref HEAD "$commit"
}

case_git_deletion() (
    local kind="$1" tmp="$2" file new base out rc expected=0
    trap 'rm -rf "$tmp"' EXIT INT TERM
    file="$tmp/nodejs-frontend/static/js/app.js"
    new="$tmp/nodejs-frontend/static/js/renamed.js"
    mkdir -p "$tmp/scripts"
    # 변경 파일 node --check만 고립시킨다. baseline/ESLint 자체는 별도 기존 회귀가 담당한다.
    printf '#!/bin/bash\nexit 0\n' > "$tmp/scripts/verify-frontend-syntax.sh"
    printf '#!/bin/bash\nexit 0\n' > "$tmp/scripts/verify-frontend-lint.sh"
    git -C "$tmp" add scripts
    fixture_commit_tree "$tmp"
    base="$(git -C "$tmp" rev-parse HEAD)"
    local options=(--level L3)
    case "$kind" in
        unstaged_delete) rm "$file" ;;
        staged_delete) git -C "$tmp" rm -q -- nodejs-frontend/static/js/app.js ;;
        committed_delete)
            git -C "$tmp" rm -q -- nodejs-frontend/static/js/app.js
            fixture_commit_tree "$tmp"; options+=(--base "$base") ;;
        unstaged_rename) mv "$file" "$new" ;;
        staged_rename) git -C "$tmp" mv -- nodejs-frontend/static/js/app.js nodejs-frontend/static/js/renamed.js ;;
        committed_rename)
            git -C "$tmp" mv -- nodejs-frontend/static/js/app.js nodejs-frontend/static/js/renamed.js
            fixture_commit_tree "$tmp"; options+=(--base "$base") ;;
        unstaged_rename_invalid)
            mv "$file" "$new"; printf 'function broken( {\n' > "$new"; expected=2 ;;
        staged_rename_invalid|committed_rename_invalid)
            git -C "$tmp" mv -- nodejs-frontend/static/js/app.js nodejs-frontend/static/js/renamed.js
            printf 'function broken( {\n' > "$new"; git -C "$tmp" add -- nodejs-frontend/static/js/renamed.js
            if [ "$kind" = committed_rename_invalid ]; then
                fixture_commit_tree "$tmp"; options+=(--base "$base")
            fi
            expected=2 ;;
        live_invalid|staged_modified_invalid)
            printf 'function broken( {\n' > "$file"; expected=2
            [ "$kind" != staged_modified_invalid ] || git -C "$tmp" add -- nodejs-frontend/static/js/app.js ;;
        untracked_invalid|staged_added_invalid|added_then_missing)
            printf 'function broken( {\n' > "$new"; expected=2
            if [ "$kind" != untracked_invalid ]; then git -C "$tmp" add -- nodejs-frontend/static/js/renamed.js; fi
            [ "$kind" != added_then_missing ] || rm "$new" ;;
        modified_then_missing)
            printf 'console.log("modified");\n' >> "$file"
            git -C "$tmp" add -- nodejs-frontend/static/js/app.js; rm "$file"; expected=2 ;;
        renamed_new_missing)
            git -C "$tmp" mv -- nodejs-frontend/static/js/app.js nodejs-frontend/static/js/renamed.js
            rm "$new"; expected=2 ;;
        staged_delete_recreated_invalid|committed_delete_recreated_invalid)
            git -C "$tmp" rm -q -- nodejs-frontend/static/js/app.js
            if [ "$kind" = committed_delete_recreated_invalid ]; then
                fixture_commit_tree "$tmp"; options+=(--base "$base")
            fi
            mkdir -p "$(dirname "$file")"
            printf 'function broken( {\n' > "$file"; expected=2 ;;
        space_delete)
            file="$tmp/nodejs-frontend/static/js/source space.js"
            printf 'console.log("space");\n' > "$file"; git -C "$tmp" add -- nodejs-frontend/static/js
            fixture_commit_tree "$tmp"; rm "$file" ;;
        literal_missing_with_neighbor_delete)
            printf 'console.log("neighbor");\n' > "$tmp/nodejs-frontend/static/js/match1.js"
            git -C "$tmp" add -- nodejs-frontend/static/js/match1.js; fixture_commit_tree "$tmp"
            printf 'console.log("new");\n' > "$tmp/nodejs-frontend/static/js/match[1].js"
            git -C "$tmp" add -- 'nodejs-frontend/static/js/match[1].js'
            rm "$tmp/nodejs-frontend/static/js/match1.js" "$tmp/nodejs-frontend/static/js/match[1].js"; expected=2 ;;
        live_valid) printf 'console.log("modified");\n' >> "$file" ;;
    esac
    out=$(CODEX_PROJECT_ROOT="$tmp" bash "$SCRIPT" "${options[@]}" 2>&1); rc=$?
    if [ "$rc" -eq "$expected" ]; then return 0; fi
    printf '%s\n' "${kind}: exit $rc (expected $expected)" "${out:0:400}"
    return 1
)

for deletion_case in unstaged_delete staged_delete committed_delete unstaged_rename staged_rename committed_rename \
    unstaged_rename_invalid staged_rename_invalid committed_rename_invalid live_invalid staged_modified_invalid \
    untracked_invalid staged_added_invalid added_then_missing modified_then_missing renamed_new_missing \
    staged_delete_recreated_invalid committed_delete_recreated_invalid space_delete literal_missing_with_neighbor_delete live_valid; do
    if with_repo "$deletion_case" case_git_deletion "$deletion_case"; then
        record_pass "git_deleted_${deletion_case}"
    else
        record_fail "git_deleted_${deletion_case}" "unexpected gate result"
    fi
done

echo "=== verify-changes smoke: $pass passed, $fail failed ==="
[ "$fail" -eq 0 ]
