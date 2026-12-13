# Resume note (read this before your brief)

A previous agent started your exact task and was stopped half-way by a provider outage
(billing / usage limit), not by a bug. Its partial work is in the repo now.

1. Read your full original brief (the file named in your task). Follow it exactly, including the final report.
2. Before writing code, inspect what already exists in your area: list the files, read them, and run your
   own tests (`npx vitest run tests/unit/<area>`). Decide what is good and keep it. Rewrite what is weak.
3. The old agent left debug tests behind (`_dbg*.test.ts`, `_probe*.test.ts`, `zz_*.test.ts`,
   `_smoke*.test.ts`, `labkits.ts` and similar). Learn what you can from them, then delete them.
   Final tests must be real, named tests.
4. Other agents work in this checkout at the same time. Stay inside your own files.
5. Everything else in the brief still applies: honest report, no claims you did not check.

Earlier runs of your task may have been stopped more than once. Trust the files, not the brief's
"what exists" list: check what is really there. You may be a different model than the brief's author
expected; the brief still applies in full. Use your own image viewer for screenshots.
