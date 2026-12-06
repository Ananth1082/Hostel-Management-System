# Hostel Management System

This is mini project for dbms course

## Features 
1. Room Management: Get the view of all rooms in the hostel
2. Request for cleaning: Request for room cleaning from the app
3. Mess Management: buy meal coupons from the app.

## Tech Statck

1. Javascript + Express for the backend
2. Sqlize ORM
3. Postgres Database
4. React + Typescript Frontend

## Runnning the project
1. Install dependencies
```sh
cd backend && npm i
cd frontend && npm i
```

The backend requires PostgreSQL to be running and the configured database to
exist before starting the server. It defaults to `localhost`, user `postgres`,
an empty password, and database `Hostel Management System`. Override these
values in `Backend/.env` with `DB_HOST`, `DB_USER`, `DB_PASSWORD`, and
`DB_NAME` when your local PostgreSQL setup differs.

3. To run the server
```sh
cd backend
node server.js
```

3. To run the frontend
```sh
cd frontend
npm run dev
```
