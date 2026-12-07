# Commons — Social Media Platform (`CodeAlpha_SocialMedia`)

A calm, editorial community and micro-publishing web application built for the **CodeAlpha Full Stack Development Internship (Task 2: Social Media Platform)**.

### Zero `npm install` Required (Campus Wi-Fi & Offline Ready)
Built completely with **pure HTML5, CSS3, Vanilla ES6+ JavaScript** on the frontend and **Node.js built-in standard modules** (`http`, `crypto`, `fs`, `path`) on the backend.

Unzip and run `node server.js` directly—no external npm packages or internet registry access needed!

---

## Key Features

- **User Authentication:** Registration and login secured with `crypto.scryptSync` salted password hashing and `HMAC-SHA256` bearer tokens.
- **Customizable Member Profiles:** Edit display name, bio, location, website link, and monogram color; view post history and live follower/following counts.
- **Topic Feeds & Search:** Publish notes under topic tags (`#engineering`, `#design`, `#craft`, `#books`, `#notes`), attach image links, and search posts or members instantly.
- **Follow / Unfollow Graph:** Follow community members and filter between **All Notes**, **Following**, and **Saved** bookmarks.
- **Likes & Threaded Comments:** Toggle likes, bookmark posts, and reply in inline comment threads.

---

## Project Structure

```text
CodeAlpha_SocialMedia_ZeroDep/
├── public/
│   ├── css/
│   │   └── styles.css        # Editorial paper & forest-green handcrafted stylesheet
│   ├── js/
│   │   └── app.js            # Vanilla JS SPA state, REST client & DOM rendering
│   └── index.html            # Application shell & accessible modals
├── src/
│   ├── lib/
│   │   ├── crypto.js         # Salted scrypt hashing & HMAC-SHA256 token signing
│   │   ├── router.js         # Lightweight REST router & static file server
│   │   └── store.js          # Atomic JSON relational persistence & seeded data
│   └── routes/
│       └── api.js            # Auth, users, profiles, follow, posts, likes & comments
├── .gitignore
├── package.json
└── server.js                 # Zero-dependency Node.js HTTP entry point
```

---

## How to Run Locally (No `npm install` Needed!)

1. Verify **Node.js v18+** is installed (`node -v`).
2. Start the server directly:
   ```bash
   node server.js
   ```
3. Open your browser at:
   ```text
   http://localhost:3004
   ```

### Pre-Seeded Demo Accounts
Click any quick demo button inside the Sign In modal or log in manually:
- **Username:** `aarav_mehta` | **Password:** `password123`
- **Username:** `naina_rao` | **Password:** `password123`
- **Username:** `kabir_sen` | **Password:** `password123`

*(Note: When uploading to GitHub for CodeAlpha submission, name your GitHub repository `CodeAlpha_SocialMedia`).*

---

## License

MIT License — Built for the **CodeAlpha Full Stack Development Internship**.
