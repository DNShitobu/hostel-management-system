# Hostel platform

Release 1: landlords list properties, an administrator checks them, and students
search and see the general area on a map.

## Run it on this computer

You need Node.js and MySQL Server 8.0. Each command goes in the project folder.

1. Start the project database and leave that window open. It listens on port 3307 and
   keeps its files in `hostel-mysql-data` in your user folder. It does not touch your
   MySQL80 service.

   ```powershell
   npm run db:start
   ```

2. In a second window, start the site, then open http://localhost:3000.

   ```powershell
   npm run dev
   ```

Test sign-ins are listed at the top of `prisma/seed.ts`.

### A fresh copy

Run `npm install` and `npx prisma generate`. Create the databases `hostel`,
`hostel_test` and `hostel_shadow` with a `hostel` user, copy `.env.example` to `.env`,
then run `npm run db:migrate` and `node --env-file=.env --import tsx prisma/seed.ts`.
Apply the migrations to `hostel_test` too (`npx prisma migrate deploy` with
`DATABASE_URL` set to the test address).

To use your own MySQL80 server instead, create the same databases there and change the
port in `.env` to 3306.

## Check it

```powershell
npm test
```

```powershell
npm run test:e2e
```

The second runs the browser tests in Chrome. Stop `npm run dev` first. Both empty the
`hostel_test` database each time.

Password reset codes are printed in the `npm run dev` window.

## Not done yet

- Viewings, messaging, contracts, payments and the landlord's tenant records.
- Sending real text messages or email.
- Confirming that a phone number or email belongs to the person.
- ID documents are stored unencrypted in `storage/`. This folder syncs to OneDrive, so
  do not load real people's documents into this copy.
