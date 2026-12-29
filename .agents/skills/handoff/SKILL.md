---
name: handoff
description: >-
  Overwrite the local session handoff at docs/handoff/CURRENT.md with the current
  goal, progress, decisions, Git state, verified and unverified items, blockers,
  and ordered next steps. Use when the user says 交接, is ending or starting a
  session, is switching agents, or a stage finished but follow-up remains.
---

# Session handoff (`docs/handoff/CURRENT.md`)

`docs/handoff/CURRENT.md` is the latest handoff only. It is gitignored and stays local. Overwrite the file; do not append history.

## When to write

- The user says 交接
- The user is ending the session, starting a new session, or switching agents
- A stage finished but follow-up remains

## New session

1. Read root `AGENTS.md`, then this handoff if it exists.
2. Run `git status --short --branch` and compare with the handoff.
3. If the handoff disagrees with code or Git, trust the repository and tell the user.
4. If the user asks to continue, follow the handoff. If the user gives a new task, do the new task and do not resume the old one unasked.
5. If a previous handoff exists, keep still-valid content when rewriting.

## Steps

1. Collect Git state (read-only): branch, tracking, HEAD, `git status --short`, and a short diff summary. Preserve existing uncommitted work.
2. Record: current goal; done; in progress; decided approach and why; verified vs unverified items; blockers and items the user must confirm; ordered next steps that name files or functions.
3. Label facts vs speculation. Never mark unexecuted commands, builds, or UI checks as verified.
4. Never write passwords, keys, or tokens.
5. Overwrite `docs/handoff/CURRENT.md` using the template below.
6. Confirm the file exists, matches current Git state, and does **not** appear in `git status`.

## Template

```markdown
# CURRENT.md — 会话交接单

> 更新时间：YYYY-MM-DD HH:mm（Asia/Shanghai）
> 本文件默认不纳入 git，只保留最新一份。

## 当前目标
- ...

## 已完成
- ...

## 进行中
- ...

## 已定方案与原因
- ...

## Git
- 分支：
- HEAD：
- 未提交改动：

## 已核实
- ...

## 未核实
- ...

## 阻塞与需用户确认
- ...

## 下一步（按顺序，写明文件或函数）
1. ...
```
