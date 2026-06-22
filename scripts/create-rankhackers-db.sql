-- Create Rankhackers role + empty databases. Prisma migrate adds tables + pgvector.
-- Run as postgres superuser:
--   psql -U postgres -h localhost -p 5432 -f scripts/create-rankhackers-db.sql

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'rankhackers') THEN
    CREATE ROLE rankhackers WITH LOGIN PASSWORD 'rankhackers';
  END IF;
END
$$;

ALTER ROLE rankhackers CREATEDB;

SELECT 'CREATE DATABASE rankhackers OWNER rankhackers'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'rankhackers')\gexec

SELECT 'CREATE DATABASE rankhackers_shadow OWNER rankhackers'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'rankhackers_shadow')\gexec
