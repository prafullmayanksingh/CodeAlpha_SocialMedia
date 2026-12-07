# Commons — Social Media Platform

A small, calm social network for writing and reading short notes. No infinite scroll, no algorithm, no dark patterns — just people posting what they are learning or building.

Built for the **CodeAlpha Full Stack Development Internship — Task 2 (Social Media Platform)**.

```text
Frontend   : HTML5 + CSS3 + Vanilla JavaScript (ES6+)
Backend    : Node.js built-in modules only (http, crypto, fs, path)
Database   : data/store.json (auto-created, atomic writes)
Dependencies: none — zero `npm install`
```

---

## Table of Contents

1. [Feature List](#feature-list)
2. [Quick Start (60 seconds)](#quick-start-60-seconds)
3. [Demo Accounts](#demo-accounts)
4. [Feature Walkthrough](#feature-walkthrough)
5. [Project Structure](#project-structure)
6. [API Reference](#api-reference)
7. [How Authentication Works](#how-authentication-works)
8. [Where Is the Data Stored?](#where-is-the-data-stored)
9. [Troubleshooting](#troubleshooting)
10. [CodeAlpha Submission Notes](#codealpha-submission-notes)

---

## Feature List

| Area | What it does |
| :--- | :--- |
| **Authentication** | Register and log in with username *or* email. Passwords hashed with `crypto.scryptSync` (random 16-byte salt, 64-byte key). Sessions use `HMAC-SHA256` signed tokens valid for 14 days. |
| **Profiles** | Every member has a display name, username, bio, location, website link and a monogram avatar colour. You can edit your own profile from the Profile page. |
| **Posting** | Write notes up to 1,000 characters, pick a topic tag, optionally attach an image by URL. Delete your own posts (this also removes its likes, comments and bookmarks). |
| **Feeds** | Three feeds — **All Notes**, **Following** (only people you follow + your own posts) and **Saved** (bookmarks). Plus tag filters and keyword search. |
| **Follow system** | Follow / unfollow any member. Follower and following counts update instantly on both profiles. You cannot follow yourself. |
| **Likes & bookmarks** | Likes are a toggle and update the counter without reloading the page. Bookmarks are private to your account and power the Saved feed. |
| **Comments** | Inline comment threads under every post with author monogram, timestamp and delete permission for your own comments. |
| **Member directory** | Right-hand rail shows suggested members, and you can search members by name, username or bio. |

---

## Quick Start (60 seconds)

**Requirement:** Node.js 18 or newer (`node -v` should print `v18.x` or higher).

```bash
# 1. Open the project folder in your terminal
cd CodeAlpha_SocialMedia

# 2. Start the server — that's it, no npm install
node server.js
```

You will see:

```text
Commons Social Media (Zero-Dep) running on http://0.0.0.0:3004
```

That line means the server is live. Now open your browser and go to:

```text
http://localhost:3004
```

> **The `0.0.0.0` in the terminal is not something you open in a browser.** It just means the server is listening on all network interfaces. Always use `localhost:3004` in Chrome/Edge/Firefox.
>
> To stop the server, press `Ctrl + C` in the terminal.

If port 3004 is already busy, run it on another port:

```bash
# Windows PowerShell
$env:PORT=4000; node server.js

# macOS / Linux
PORT=4000 node server.js
```

---

## Demo Accounts

The database seeds four members on first run. All of them share the same password.

| Username | Password | What they are |
| :--- | :--- | :--- |
| `aarav_mehta` | `password123` | Backend developer, posts about Node.js |
| `naina_rao` | `password123` | Interface designer, posts about typography |
| `kabir_sen` | `password123` | Full-stack intern, posts about books & tools |
| `meera_joshi` | `password123` | Frontend craft, CSS grid systems |

You can also click the demo buttons on the Sign In screen — they fill the form for you.

---

## Feature Walkthrough

Want to check every requirement in under five minutes? Do this:

1. **Register** a new account from the Sign Up form. Then **log in** with the same credentials.
2. **Write a post** — pick a tag like `engineering`, hit Publish, and watch it appear at the top of the All Notes feed.
3. **Like** someone else's post and **bookmark** it. Open the **Saved** filter — your bookmarked post should be there.
4. **Comment** on a post, then delete your comment (trash icon next to it).
5. **Follow** `naina_rao` from the member list. Switch the feed to **Following** — only her posts and your own should appear.
6. Open a **profile**, click **Edit Profile**, change the bio and avatar colour, save, and reload the page — the changes persist.
7. **Search** for a keyword in the search bar and search a member by name in the right rail.

Every action above is a real REST call to the backend; nothing is faked in the frontend.

---

## Project Structure

```text
CodeAlpha_SocialMedia/
├── public/
│   ├── css/
│   │   └── styles.css      # Editorial paper + forest-green stylesheet (no frameworks)
│   ├── js/
│   │   └── app.js          # SPA state, fetch client, DOM rendering, modals
│   └── index.html          # App shell: feed, composer, profile, auth modals
├── src/
│   ├── lib/
│   │   ├── crypto.js       # scrypt password hashing + HMAC-SHA256 tokens
│   │   ├── router.js       # tiny REST router, JSON parsing, static file server
│   │   └── store.js        # JSON store, atomic writes, first-run seed data
│   └── routes/
│       └── api.js          # all auth / users / posts / comments endpoints
├── data/
│   └── store.json          # created automatically on first run (gitignored)
├── .gitignore
├── package.json            # metadata only — zero dependencies
├── README.md
└── server.js               # entry point: wires router + static server
```

Roughly 3,800 lines of code, no build step, no bundler, no framework.

---

## API Reference

All responses are JSON. Protected routes expect an `Authorization: Bearer <token>` header.

### Health

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Liveness check |

### Authentication

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | — | `{ username, displayName, email, password }` → `{ token, user }` |
| `POST` | `/api/auth/login` | — | `{ identifier, password }` (username or email) → `{ token, user }` |
| `GET` | `/api/auth/me` | ✔ | Current signed-in user |

### Users & Profiles

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users/suggested?q=` | — | Member directory / search |
| `GET` | `/api/users/:username` | — | Profile + followers + following lists |
| `PUT` | `/api/users/me` | ✔ | Update display name, bio, location, website, avatar colour |
| `POST` | `/api/users/:username/follow` | ✔ | Toggle follow → `{ following, followers_count }` |

### Posts

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/posts?feed=all\|following\|bookmarks&tag=&username=&q=` | — | Filtered feed |
| `POST` | `/api/posts` | ✔ | `{ content, tag, imageUrl }` |
| `DELETE` | `/api/posts/:id` | ✔ | Delete own post and its children |
| `POST` | `/api/posts/:id/like` | ✔ | Toggle like → `{ liked, likes_count }` |
| `POST` | `/api/posts/:id/bookmark` | ✔ | Toggle bookmark → `{ bookmarked }` |
| `GET` | `/api/posts/tags` | — | Tag list with post counts |

### Comments

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/posts/:id/comments` | — | Thread for a post |
| `POST` | `/api/posts/:id/comments` | ✔ | Add comment (1–500 chars) |
| `DELETE` | `/api/posts/:postId/comments/:commentId` | ✔ | Delete own comment |

Quick manual test from a second terminal:

```bash
# log in and copy the token from the response
curl -s -X POST http://localhost:3004/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"identifier\":\"aarav_mehta\",\"password\":\"password123\"}"

# use it
curl -s http://localhost:3004/api/auth/me -H "Authorization: Bearer <PASTE_TOKEN_HERE>"
```

*(On macOS/Linux use `\` instead of `^` for line continuation.)*

---

## How Authentication Works

1. On register, the password is hashed with `crypto.scryptSync(password, salt, 64)` using a fresh random 16-byte salt, stored as `salt:hash`.
2. Login compares hashes with `crypto.timingSafeEqual` (constant-time, so no timing leaks).
3. A token is signed as `base64url(header).base64url(payload).HMAC-SHA256` with `exp = now + 14 days`. The secret comes from `JWT_SECRET` if set, otherwise a built-in development default.
4. Every protected route verifies the signature and expiry before the handler runs, and loads the user from the store.

Passwords never leave the server in any response, and plain-text passwords are never written to disk.

---

## Where Is the Data Stored?

Everything lives in **`data/store.json`**:

```json
{
  "counters": { "user": 4, "post": 4, "comment": 4 },
  "users": [...],
  "follows": [...],
  "posts": [...],
  "likes": [...],
  "bookmarks": [...],
  "comments": [...]
}
```

- The file is created automatically on first run and seeded with the demo members, posts, likes and comments above.
- Writes are atomic: data is written to a `.tmp` file and then renamed, so a crash mid-write cannot corrupt the database.
- The file is gitignored. Delete it and restart the server to get a clean seeded database again.

---

## Troubleshooting

| Problem | Cause | Fix |
| :--- | :--- | :--- |
| `running on http://0.0.0.0:3004` and nothing else | This is the success message, not an error | Open `http://localhost:3004` in the browser |
| Browser says "site can't be reached" | Server not running, or wrong port | Make sure the terminal still shows the running message; check the port number |
| `EADDRINUSE: address already in use` | Another copy is still running on that port | Close the old terminal, or start with `PORT=4000` |
| `Cannot find module 'express'` | You are running an older Express version of the project | Use this zero-dependency version — it has no `require('express')` anywhere |
| Login says "Invalid credentials" | Typo in username/password | Use `aarav_mehta` / `password123`, or register a new account |
| Posts disappeared | `data/store.json` was deleted | That's the reset behaviour — restart the server and it reseeds |

---

## CodeAlpha Submission Notes

- **GitHub repository name must be:** `CodeAlpha_SocialMedia`
- Recommended repo root: `server.js`, `package.json`, `README.md`, `public/`, `src/`, `.gitignore` (do **not** commit `data/store.json`).
- In the LinkedIn video, show: `node server.js` → browser login → publish a post → like/comment → follow a member → `src/routes/api.js` in the editor.
- Tag `@CodeAlpha` in the post and include the GitHub repo link.

---

## License

MIT — free to read, fork and learn from.
