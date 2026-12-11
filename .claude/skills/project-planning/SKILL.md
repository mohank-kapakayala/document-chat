---
name: project-planning
description: Break a DocChat feature or milestone into small, verifiable steps in priority order (P0 before P1 before P2). Use when starting a milestone or re-planning after a blocker.
---
# Project planning

1. Restate the milestone and its priority (P0 mandatory, P1 important, P2 only if time remains).
2. Inspect what exists (`git status`, the relevant folders) before planning. Reuse before adding.
3. Write at most 6 steps. Each step ends with a check you can run (a test, a curl, a UI flow).
4. Order by the vertical slice first: register → login → upload PDF → ask → answer → view citation.
5. Name the agent for each step: solution-architect (plan), fullstack-engineer (API + UI), rag-engineer (pipeline), security-reviewer (review).
6. Record blockers that need the user (credentials, installs) and keep working on everything else.

Never drop a P0 item for a P2 one.
