# Architecture rules
- Interactive attendance uses `recordAttendance` exclusively and reads confirmed daily statuses from the shared store; this preserves existing persistence and prevents optimistic false completion.
- Card-session helpers have Bun unit tests alongside their source; this verifies pending, ordering and write-lock rules without accessing institutional data.
- Student subject-history navigation uses the stable subject code in the existing history page's URL; a pure tested filter keeps subject selection isolated without duplicating data queries.
- Scheduling mutations use authenticated transactional assignment RPCs; published revisions are separate from proposals so students never read drafts.
- The UI keeps `clave_materia` as a compatibility reference (assignment UUID after hydration) and `catalog_code` as the display code; all attendance and schedule joins use the reference, never the display code.
- Scheduling SQL is reviewed and tested only in disposable in-memory fixtures until the owner approves applying it; no production writes or commits are authorized for this request.
