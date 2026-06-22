-- Drop Rankhackers dev databases (run as postgres superuser).
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname IN ('rankhackers', 'rankhackers_shadow')
  AND pid <> pg_backend_pid();

DROP DATABASE IF EXISTS rankhackers;
DROP DATABASE IF EXISTS rankhackers_shadow;
