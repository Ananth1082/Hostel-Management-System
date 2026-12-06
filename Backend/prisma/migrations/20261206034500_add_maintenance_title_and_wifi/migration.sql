-- Add the "Request title" field the Maintenance Requests screen collects.
-- Nullable on purpose: rows created before this column existed have none,
-- and backfilling them with a placeholder would invent data. The API
-- requires a title on every new request.
ALTER TABLE "maintenance_requests" ADD COLUMN "title" TEXT;

-- Rename the category to match the design, which says "Wi-Fi".
--
-- RENAME VALUE rewrites the label in place and keeps every existing row.
-- The generated migration would instead create a new type, cast the column
-- and drop the old one, which fails outright if any row still holds the old
-- value. Verified before writing this: no row used 'Internet'.
ALTER TYPE "enum_maintenance_requests_category" RENAME VALUE 'Internet' TO 'Wi-Fi';
