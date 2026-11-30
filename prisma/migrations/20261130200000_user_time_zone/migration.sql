-- Each user's own time zone. Null means the app default.
ALTER TABLE "User" ADD COLUMN "timeZone" TEXT;
