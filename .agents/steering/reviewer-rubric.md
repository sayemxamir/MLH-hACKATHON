# Reviewer Agent Rubric

Before marking any feature done (or spawning a `research` / review subagent), verify:

1. **Spec Match:** Does the implementation satisfy every acceptance criterion in `docs/specs/<feature>.md`?
2. **Test Coverage:** Are there passing automated tests for both the happy path and edge/error cases?
3. **Regression Check:** Do all earlier feature tests still pass?
4. **Security Check:** No hardcoded secrets, unsafe shell calls, or unvalidated user input?
5. **Demo Polish:** If UI-facing, are loading, empty, and error states handled cleanly?
6. **Code Simplicity:** No duplicated logic, dead code, or unused dependencies.
