# Architecture rules
- Interactive attendance uses `recordAttendance` exclusively and reads confirmed daily statuses from the shared store; this preserves existing persistence and prevents optimistic false completion.
- Card-session helpers have Bun unit tests alongside their source; this verifies pending, ordering and write-lock rules without accessing institutional data.
- Student subject-history navigation uses the stable subject code in the existing history page's URL; a pure tested filter keeps subject selection isolated without duplicating data queries.