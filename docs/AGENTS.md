# AGENTS.md

## Project context

Consult relevant documentation before making changes:

- `README.md` — project overview and development instructions.
- `docs/PRD.md` — product requirements and scope.
- `docs/DESIGN.md` — visual design guidelines.
- `docs/DECISIONS.md` — engineering decisions and rationale.
- `docs/DETECTION.md` — detection specification, supported scenarios and expected behaviour.
- `docs/ROADMAP.md` — product direction and release priorities.

## Development principles

- Prefer simple, readable and maintainable solutions.
- Reuse existing code, assets and design tokens where appropriate.
- Avoid unnecessary abstractions, dependencies and premature optimization.
- Follow existing conventions.
- Do not expand product scope beyond the requested task.
- Preserve existing functionality unless explicitly instructed otherwise.
- Ask for clarification when consequential requirements are ambiguous.

## Testing

- Run relevant tests after modifying code.
- Add or update regression tests when behaviour changes.
- Use DETECTION.md and real captures as references for detection tests.
- Do not weaken tests simply to make them pass.
- Report failing or unverified tests honestly.

## Documentation

- Keep documentation consistent with the implementation.
- Update DECISIONS.md when introducing, changing or reversing a significant engineering decision.
- Update DETECTION.md when supported scenarios, detection rules or expected behaviour change.
- Update the privacy policy if data handling practices change.
- Do not document trivial changes or duplicate information unnecessarily.

## Completion

Before completing a task, review the resulting changes for correctness, unnecessary complexity and unintended side effects. Summarize significant changes, test results and remaining limitations.
