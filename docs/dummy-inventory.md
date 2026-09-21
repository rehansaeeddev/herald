# Dummy-data inventory → moved

The single source of truth is the backend copy:

**`herald backend laravel/docs/dummy-inventory.md`**

It holds the full REAL / DUMMY / DEAD audit of the remaining port pages
(Automations + builder, Carts & orders, Setup wizard, plus the already-ported
Campaigns + Dashboard), the **locked decisions** for each, and the seed provenance
(the fake numbers are seeded rows from the reference app's `seed-demo.mjs`, not code
literals). Everything unique that used to live here has been merged there.
