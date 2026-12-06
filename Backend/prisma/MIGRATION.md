# Moving from Sequelize to Prisma

Sequelize is gone. `app/models/` and `app/config/db.config.js` were deleted;
`prisma/schema.prisma` is now the only description of the database, and
`app/prisma.js` exports the single client the app shares.

## First-time setup

```bash
cd Backend
cp .env.example .env          # then edit DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate dev --name init
npm run seed                  # roles, users, rooms, beds, menu
npm run dev
```

`GET /health` answers `{"status":"ok","database":"up"}` once the connection
works, so you can tell a bad `DATABASE_URL` from a crashed server.

## Schema changes from here on

`db.sequelize.sync()` is no longer called at boot. It created missing tables
but silently never altered an existing one, so a changed column just didn't
take effect. Prisma Migrate replaces it:

```bash
npx prisma migrate dev --name add_fee_table   # development: writes a migration
npx prisma migrate deploy                     # production: applies pending ones
npx prisma generate                           # after editing schema.prisma
```

## If you already have a Sequelize-created database

The schema `@@map`s every table to the name Sequelize generated (`users`,
`rooms`, `room_users`, `user_roles`, `beds`, `bookings`, `menus`, `coupons`,
`tickets`, `attendances`, `leaves`, `notifications`, `roomservices`) and every
enum to Sequelize's `enum_<table>_<column>` convention, so the shapes line up.
Baseline rather than migrate, or `migrate dev` will try to create tables that
already exist:

```bash
npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma \
  --script > prisma/migrations/0_init/migration.sql
npx prisma migrate resolve --applied 0_init
```

Differences you will hit if you baseline an old database:

| Was | Now | Why |
| --- | --- | --- |
| `rooms.userId` | dropped | A leftover of `db.user.hasOne(db.room)`. No controller ever read it. |
| `leaves.fromDate`/`toDate` were `unique` | not unique | They made the dates globally unique, so two students could not take leave on the same day. The composite primary key `(userId, fromDate)` is what was meant. |
| `room_users.userId` was `INTEGER` | `String` | It disagreed with `users.id`, which is a string. |
| `user_roles` / `room_users` had `createdAt`/`updatedAt` | dropped | Sequelize adds them to join tables created from a string. Nothing read them. |
| `notifications.senderId`/`recipientId` | real foreign keys | They were already declared as references; the seed row pointed at `NNM20HM001`, who was never created, so seeding failed. The seed now uses `NNM22CS007` and skips rows whose users are missing. |

## Things Prisma does not do, and where they went instead

Prisma has no model-level validators or hooks, so two checks that lived on
`user.model.js` moved into application code:

- the `NNMYYBBnnn` id format and the email check are in
  [`app/Helper/validate.js`](../app/Helper/validate.js), called from
  `auth.controller.js` before the insert.

Two other translations exist because Prisma identifiers are more restrictive
than Postgres enum labels:

- `rooms.type` stores `Single-AC` but the Prisma client spells it `Single_AC`;
  likewise `leaves.leaveType` stores `End of Semester` as `End_of_Semester`.
  [`app/Helper/enums.js`](../app/Helper/enums.js) converts at the controller
  boundary so the HTTP API is unchanged.
- Sequelize's `DATEONLY` gave the API plain `YYYY-MM-DD` strings. Prisma types
  a `@db.Date` column as a `Date`, which would serialize with a time part, so
  [`app/Helper/dates.js`](../app/Helper/dates.js) parses on the way in and
  formats on the way out for `attendances.date`, `leaves.fromDate`,
  `leaves.toDate`, `tickets.date` and `roomservices.date`.

## Query translations, for reference

| Sequelize | Prisma |
| --- | --- |
| `Model.findByPk(id)` | `prisma.model.findUnique({ where: { id } })` |
| `Model.findOne({ where })` | `findUnique` on a unique key, else `findFirst` |
| `Model.findAll({ where, order })` | `prisma.model.findMany({ where, orderBy })` |
| `Model.findOrCreate` | `upsert`, or `createMany({ skipDuplicates: true })` |
| `instance.update({ ... })` | `prisma.model.update({ where, data })` |
| `room.getUsers()` | `include: { userLinks: { select: { user: true } } }` |
| `room.countUsers()` | `prisma.roomUser.count({ where: { roomId } })` |
| `user.setRoles([...])` | nested `roles: { create: [{ roleId }] }` |
| `Op.between` | `{ gte, lte }` |
| `Op.like "x%"` | `{ startsWith: "x" }` |
| `Op.or: [...]` (value list) | `{ in: [...] }` |
| `sequelize.transaction(t => ...)` | `prisma.$transaction(tx => ...)` |
| `SequelizeUniqueConstraintError` | `error.code === "P2002"` |
| record-not-found on update/delete | `error.code === "P2025"` |
| foreign key violation | `error.code === "P2003"` |
