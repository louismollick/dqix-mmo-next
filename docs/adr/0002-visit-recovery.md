# Commit a Visit as one unit

Each solo game or Visit commits before sending a frame. Absent seats still advance and recover with the group. A failed write stops just that game or Visit. WAL with NORMAL sync preserves committed frames on process crashes. A worker copies the log into the database, so the game rarely waits for the disk. A power loss can discard recent commits.
