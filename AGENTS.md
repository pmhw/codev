# Codev UI

- For Codev-owned modal confirmations, notices and text inputs, use the shared Codev dialog. Inside `codex-chat`, use `dialogs.js`. Other extensions can call `codev.showDialog`.
- Use `codev.reviewOperation` for command and file approvals. Keep cancellation and approval semantics intact.
- Do not add native modal message boxes or `showInputBox` calls for Codev flows. File pickers and quick picks use the editor APIs.
