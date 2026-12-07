/**
 * Zero-dependency Atomic JSON Relational Store for Commons Social Media
 * Stores users, posts, comments, likes, bookmarks, and follows in data/store.json
 */

const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./crypto');

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const storePath = path.join(dataDir, 'store.json');

function createInitialSeedData() {
  const now = Date.now();
  const ago = (mins) => new Date(now - mins * 60 * 1000).toISOString();
  const pwHash = hashPassword('password123');

  const users = [
    {
      id: 1,
      username: 'aarav_mehta',
      display_name: 'Aarav Mehta',
      email: 'aarav@example.com',
      password_hash: pwHash,
      bio: 'Backend developer working with Node.js and clean REST APIs. Writing small notes on reliable software.',
      location: 'Indore, India',
      website: 'github.com/aarav-mehta',
      avatar_color: '#2F5D50',
      created_at: ago(60 * 48)
    },
    {
      id: 2,
      username: 'naina_rao',
      display_name: 'Naina Rao',
      email: 'naina@example.com',
      password_hash: pwHash,
      bio: 'Interface designer focused on readable typography, tactile web layouts, and calm digital tools.',
      location: 'Bengaluru, India',
      website: 'nainarao.design',
      avatar_color: '#8C4A32',
      created_at: ago(60 * 42)
    },
    {
      id: 3,
      username: 'kabir_sen',
      display_name: 'Kabir Sen',
      email: 'kabir@example.com',
      password_hash: pwHash,
      bio: 'Full-stack intern building small tools over weekends. Currently reading Designing Data-Intensive Applications.',
      location: 'Pune, India',
      website: 'kabirsen.dev',
      avatar_color: '#3A506B',
      created_at: ago(60 * 36)
    },
    {
      id: 4,
      username: 'meera_joshi',
      display_name: 'Meera Joshi',
      email: 'meera@example.com',
      password_hash: pwHash,
      bio: 'Frontend craft, CSS grid systems, and coffee-shop sketches. Less noise, better structure.',
      location: 'Jaipur, India',
      website: '',
      avatar_color: '#6B4E3D',
      created_at: ago(60 * 24)
    }
  ];

  const follows = [
    { follower_id: 1, following_id: 2, created_at: ago(60 * 20) },
    { follower_id: 1, following_id: 3, created_at: ago(60 * 19) },
    { follower_id: 2, following_id: 1, created_at: ago(60 * 18) },
    { follower_id: 2, following_id: 4, created_at: ago(60 * 17) },
    { follower_id: 3, following_id: 1, created_at: ago(60 * 16) },
    { follower_id: 3, following_id: 2, created_at: ago(60 * 15) },
    { follower_id: 4, following_id: 2, created_at: ago(60 * 14) },
    { follower_id: 4, following_id: 1, created_at: ago(60 * 13) }
  ];

  const posts = [
    {
      id: 1,
      user_id: 2,
      content:
        'Switched a client dashboard away from heavy shadows and neon gradients back to warm paper tones, hairline 1px borders, and proper line-height. Readability testing scores went up immediately and support tickets dropped.',
      tag: 'design',
      image_url: '',
      created_at: ago(360)
    },
    {
      id: 2,
      user_id: 1,
      content:
        'Zero-dependency Node.js servers are surprisingly capable for student and internal tools: built-in http, crypto.scryptSync, and atomic file persistence run anywhere—even on restricted campus networks without npm registry access.',
      tag: 'engineering',
      image_url: '',
      created_at: ago(240)
    },
    {
      id: 3,
      user_id: 3,
      content:
        'Finished Chapters 1 to 3 of Designing Data-Intensive Applications this week. Understanding B-trees vs LSM-trees made database indexing click in a way university slides never quite managed.',
      tag: 'books',
      image_url: '',
      created_at: ago(120)
    },
    {
      id: 4,
      user_id: 4,
      content:
        'Weekend desk setup rule: keep a paper notebook next to the keyboard before writing any CSS. Sketching three column proportions on paper saves an hour of tweaking flexbox numbers in DevTools.',
      tag: 'craft',
      image_url: '',
      created_at: ago(45)
    }
  ];

  const likes = [
    { post_id: 1, user_id: 1 },
    { post_id: 1, user_id: 3 },
    { post_id: 1, user_id: 4 },
    { post_id: 2, user_id: 2 },
    { post_id: 2, user_id: 3 },
    { post_id: 3, user_id: 1 },
    { post_id: 4, user_id: 2 },
    { post_id: 4, user_id: 1 }
  ];

  const bookmarks = [];

  const comments = [
    {
      id: 1,
      post_id: 1,
      user_id: 1,
      content: 'Completely agree. Good contrast and generous spacing age so much better than trendy visual effects.',
      created_at: ago(300)
    },
    {
      id: 2,
      post_id: 1,
      user_id: 4,
      content: 'Warm off-white backgrounds also reduce eye strain during long reading sessions.',
      created_at: ago(250)
    },
    {
      id: 3,
      post_id: 2,
      user_id: 3,
      content: 'Being able to clone a repo and run `node server.js` immediately without waiting on packages is huge!',
      created_at: ago(180)
    },
    {
      id: 4,
      post_id: 4,
      user_id: 2,
      content: 'Paper thumbnails first, always. Even 3 minutes with a pen clarifies hierarchy.',
      created_at: ago(20)
    }
  ];

  return {
    counters: {
      user: 4,
      post: 4,
      comment: 4
    },
    users,
    follows,
    posts,
    likes,
    bookmarks,
    comments
  };
}

class DataStore {
  constructor() {
    this.state = null;
    this._load();
  }

  _load() {
    if (fs.existsSync(storePath)) {
      try {
        this.state = JSON.parse(fs.readFileSync(storePath, 'utf8'));
        return;
      } catch (_err) {
        // Recreate if corrupted
      }
    }
    this.state = createInitialSeedData();
    this.save();
  }

  save() {
    const tmp = `${storePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmp, storePath);
  }
}

const store = new DataStore();
module.exports = { store };
