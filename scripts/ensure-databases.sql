SELECT 'CREATE DATABASE rankhackers OWNER rankhackers'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'rankhackers')\gexec

SELECT 'CREATE DATABASE rankhackers_shadow OWNER rankhackers'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'rankhackers_shadow')\gexec
