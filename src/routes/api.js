const { sendJson } = require('../lib/router');
const { store } = require('../lib/store');
const { hashPassword, verifyPassword, signToken } = require('../lib/crypto');

const AVATAR_PALETTE = ['#2F5D50', '#8C4A32', '#3A506B', '#6B4E3D', '#4A5D23', '#7A3E48'];
const ALLOWED_TAGS = ['general', 'engineering', 'design', 'books', 'craft', 'notes'];

function formatUser(user, viewerId = 0, includeEmail = false) {
  if (!user) return null;
  const followersCount = store.state.follows.filter((f) => f.following_id === user.id).length;
  const followingCount = store.state.follows.filter((f) => f.follower_id === user.id).length;
  const postsCount = store.state.posts.filter((p) => p.user_id === user.id).length;
  const isFollowing = viewerId
    ? store.state.follows.some((f) => f.follower_id === viewerId && f.following_id === user.id)
    : false;

  const base = {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    bio: user.bio || '',
    location: user.location || '',
    website: user.website || '',
    avatar_color: user.avatar_color,
    created_at: user.created_at,
    followers_count: followersCount,
    following_count: followingCount,
    posts_count: postsCount,
    is_following: isFollowing
  };

  if (includeEmail) base.email = user.email;
  return base;
}

function formatPost(post, viewerId = 0) {
  const author = store.state.users.find((u) => u.id === post.user_id);
  const likesCount = store.state.likes.filter((l) => l.post_id === post.id).length;
  const commentsCount = store.state.comments.filter((c) => c.post_id === post.id).length;
  const isLiked = viewerId
    ? store.state.likes.some((l) => l.post_id === post.id && l.user_id === viewerId)
    : false;
  const isBookmarked = viewerId
    ? store.state.bookmarks.some((b) => b.post_id === post.id && b.user_id === viewerId)
    : false;
  const authorFollowed = viewerId
    ? store.state.follows.some((f) => f.follower_id === viewerId && f.following_id === post.user_id)
    : false;

  return {
    id: post.id,
    user_id: post.user_id,
    content: post.content,
    tag: post.tag,
    image_url: post.image_url || '',
    created_at: post.created_at,
    username: author ? author.username : 'member',
    display_name: author ? author.display_name : 'Member',
    avatar_color: author ? author.avatar_color : '#2F5D50',
    likes_count: likesCount,
    comments_count: commentsCount,
    is_liked: isLiked,
    is_bookmarked: isBookmarked,
    author_followed: authorFollowed
  };
}

function registerApiRoutes(router) {
  router.get('/api/health', (_req, res) => {
    sendJson(res, 200, { status: 'ok', service: 'Commons Social API (Zero-Dependency)' });
  });

  /* ------------------------------------------------------------------------
     Authentication Routes
     ------------------------------------------------------------------------ */
  router.post('/api/auth/register', (req, res) => {
    const { username, displayName, email, password } = req.body;
    if (!username || !displayName || !email || !password) {
      return sendJson(res, 400, { error: 'All fields are required.' });
    }

    const cleanUsername = String(username).trim().toLowerCase();
    const cleanName = String(displayName).trim();
    const cleanEmail = String(email).trim().toLowerCase();

    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      return sendJson(res, 400, {
        error: 'Username must be 3–24 characters using letters, numbers, or underscores.'
      });
    }
    if (cleanName.length < 2 || cleanName.length > 50) {
      return sendJson(res, 400, { error: 'Display name must be between 2 and 50 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return sendJson(res, 400, { error: 'Please provide a valid email address.' });
    }
    if (String(password).length < 6) {
      return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
    }

    const existing = store.state.users.find(
      (u) => u.username.toLowerCase() === cleanUsername || u.email.toLowerCase() === cleanEmail
    );
    if (existing) {
      return sendJson(res, 409, {
        error:
          existing.username.toLowerCase() === cleanUsername
            ? 'That username is already taken.'
            : 'An account with that email already exists.'
      });
    }

    const nextId = (store.state.counters.user || store.state.users.length) + 1;
    store.state.counters.user = nextId;

    const newUser = {
      id: nextId,
      username: cleanUsername,
      display_name: cleanName,
      email: cleanEmail,
      password_hash: hashPassword(password),
      bio: '',
      location: '',
      website: '',
      avatar_color: AVATAR_PALETTE[nextId % AVATAR_PALETTE.length],
      created_at: new Date().toISOString()
    };

    store.state.users.push(newUser);
    store.save();

    return sendJson(res, 201, {
      token: signToken(newUser.id),
      user: formatUser(newUser, newUser.id, true)
    });
  });

  router.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return sendJson(res, 400, { error: 'Username/email and password are required.' });
    }

    const cleanId = String(identifier).trim().toLowerCase();
    const user = store.state.users.find(
      (u) => u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId
    );

    if (!user || !verifyPassword(password, user.password_hash)) {
      return sendJson(res, 401, { error: 'Invalid credentials. Please check and try again.' });
    }

    return sendJson(res, 200, {
      token: signToken(user.id),
      user: formatUser(user, user.id, true)
    });
  });

  router.get('/api/auth/me', (req, res) => {
    sendJson(res, 200, { user: formatUser(req.user, req.user.id, true) });
  }, { auth: true });

  /* ------------------------------------------------------------------------
     Users, Profiles & Follow Graph
     ------------------------------------------------------------------------ */
  router.get('/api/users/suggested', (req, res) => {
    const viewerId = req.user ? req.user.id : 0;
    const q = req.query.q ? String(req.query.q).trim().toLowerCase() : '';

    let candidates = store.state.users.map((u) => formatUser(u, viewerId, false));

    if (q) {
      candidates = candidates.filter(
        (u) =>
          u.username.toLowerCase().includes(q) ||
          u.display_name.toLowerCase().includes(q) ||
          u.bio.toLowerCase().includes(q)
      );
    } else {
      candidates = candidates
        .filter((u) => u.id !== viewerId)
        .sort((a, b) => Number(a.is_following) - Number(b.is_following) || b.followers_count - a.followers_count);
    }

    sendJson(res, 200, { users: candidates.slice(0, 12) });
  });

  router.put('/api/users/me', (req, res) => {
    const { displayName, bio, location, website, avatarColor } = req.body;
    const cleanName = displayName !== undefined ? String(displayName).trim() : req.user.display_name;

    if (cleanName.length < 2 || cleanName.length > 50) {
      return sendJson(res, 400, { error: 'Display name must be 2–50 characters.' });
    }

    req.user.display_name = cleanName;
    if (bio !== undefined) req.user.bio = String(bio).trim().slice(0, 240);
    if (location !== undefined) req.user.location = String(location).trim().slice(0, 60);
    if (website !== undefined) req.user.website = String(website).trim().slice(0, 120);
    if (avatarColor && /^#[0-9A-Fa-f]{6}$/.test(avatarColor)) {
      req.user.avatar_color = avatarColor;
    }

    store.save();
    return sendJson(res, 200, { user: formatUser(req.user, req.user.id, true) });
  }, { auth: true });

  router.get('/api/users/:username', (req, res) => {
    const viewerId = req.user ? req.user.id : 0;
    const uname = String(req.params.username).trim().toLowerCase();
    const target = store.state.users.find((u) => u.username.toLowerCase() === uname);

    if (!target) {
      return sendJson(res, 404, { error: 'Member not found.' });
    }

    const followers = store.state.follows
      .filter((f) => f.following_id === target.id)
      .map((f) => store.state.users.find((u) => u.id === f.follower_id))
      .filter(Boolean)
      .map((u) => ({
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        avatar_color: u.avatar_color,
        bio: u.bio
      }));

    const following = store.state.follows
      .filter((f) => f.follower_id === target.id)
      .map((f) => store.state.users.find((u) => u.id === f.following_id))
      .filter(Boolean)
      .map((u) => ({
        id: u.id,
        username: u.username,
        display_name: u.display_name,
        avatar_color: u.avatar_color,
        bio: u.bio
      }));

    return sendJson(res, 200, {
      profile: {
        ...formatUser(target, viewerId, false),
        is_self: viewerId === target.id
      },
      followers,
      following
    });
  });

  router.post('/api/users/:username/follow', (req, res) => {
    const uname = String(req.params.username).trim().toLowerCase();
    const target = store.state.users.find((u) => u.username.toLowerCase() === uname);

    if (!target) return sendJson(res, 404, { error: 'Member not found.' });
    if (target.id === req.user.id) {
      return sendJson(res, 400, { error: 'You cannot follow your own account.' });
    }

    const idx = store.state.follows.findIndex(
      (f) => f.follower_id === req.user.id && f.following_id === target.id
    );

    let following = false;
    if (idx !== -1) {
      store.state.follows.splice(idx, 1);
      following = false;
    } else {
      store.state.follows.push({
        follower_id: req.user.id,
        following_id: target.id,
        created_at: new Date().toISOString()
      });
      following = true;
    }

    store.save();

    return sendJson(res, 200, {
      following,
      followers_count: store.state.follows.filter((f) => f.following_id === target.id).length,
      viewer_following_count: store.state.follows.filter((f) => f.follower_id === req.user.id).length
    });
  }, { auth: true });

  /* ------------------------------------------------------------------------
     Posts, Likes, Bookmarks & Comments
     ------------------------------------------------------------------------ */
  router.get('/api/posts/tags', (_req, res) => {
    const counts = {};
    store.state.posts.forEach((p) => {
      counts[p.tag] = (counts[p.tag] || 0) + 1;
    });
    const tags = Object.entries(counts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
    sendJson(res, 200, { tags });
  });

  router.get('/api/posts', (req, res) => {
    const viewerId = req.user ? req.user.id : 0;
    const feed = String(req.query.feed || 'all').toLowerCase();
    const username = req.query.username ? String(req.query.username).trim().toLowerCase() : '';
    const tag = req.query.tag ? String(req.query.tag).trim().toLowerCase() : '';
    const q = req.query.q ? String(req.query.q).trim().toLowerCase() : '';

    if ((feed === 'following' || feed === 'bookmarks') && !viewerId) {
      return sendJson(res, 200, { posts: [] });
    }

    const followingSet = new Set(
      store.state.follows.filter((f) => f.follower_id === viewerId).map((f) => f.following_id)
    );
    const bookmarkSet = new Set(
      store.state.bookmarks.filter((b) => b.user_id === viewerId).map((b) => b.post_id)
    );

    const list = store.state.posts
      .slice()
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
      .map((p) => formatPost(p, viewerId))
      .filter((p) => {
        if (feed === 'following' && p.user_id !== viewerId && !followingSet.has(p.user_id)) {
          return false;
        }
        if (feed === 'bookmarks' && !bookmarkSet.has(p.id)) {
          return false;
        }
        if (username && p.username.toLowerCase() !== username) {
          return false;
        }
        if (tag && tag !== 'all' && p.tag !== tag) {
          return false;
        }
        if (q) {
          const hay = `${p.content} ${p.display_name} ${p.username}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    sendJson(res, 200, { posts: list.slice(0, 60) });
  });

  router.post('/api/posts', (req, res) => {
    const { content, tag, imageUrl } = req.body;
    const cleanContent = content ? String(content).trim() : '';
    if (!cleanContent) {
      return sendJson(res, 400, { error: 'Post content cannot be empty.' });
    }
    if (cleanContent.length > 1000) {
      return sendJson(res, 400, { error: 'Posts are limited to 1,000 characters.' });
    }

    const cleanTag =
      tag && ALLOWED_TAGS.includes(String(tag).toLowerCase()) ? String(tag).toLowerCase() : 'general';
    const cleanImage = imageUrl ? String(imageUrl).trim().slice(0, 500) : '';
    if (cleanImage && !/^https?:\/\/.+/i.test(cleanImage) && !/^data:image\/.+/i.test(cleanImage)) {
      return sendJson(res, 400, { error: 'Image link must be a valid http(s) URL.' });
    }

    const nextId = (store.state.counters.post || store.state.posts.length) + 1;
    store.state.counters.post = nextId;

    const post = {
      id: nextId,
      user_id: req.user.id,
      content: cleanContent,
      tag: cleanTag,
      image_url: cleanImage,
      created_at: new Date().toISOString()
    };

    store.state.posts.push(post);
    store.save();

    return sendJson(res, 201, { post: formatPost(post, req.user.id) });
  }, { auth: true });

  router.delete('/api/posts/:id', (req, res) => {
    const postId = Number(req.params.id);
    const idx = store.state.posts.findIndex((p) => p.id === postId);
    if (idx === -1) return sendJson(res, 404, { error: 'Post not found.' });

    if (store.state.posts[idx].user_id !== req.user.id) {
      return sendJson(res, 403, { error: 'You can only delete your own posts.' });
    }

    store.state.posts.splice(idx, 1);
    store.state.comments = store.state.comments.filter((c) => c.post_id !== postId);
    store.state.likes = store.state.likes.filter((l) => l.post_id !== postId);
    store.state.bookmarks = store.state.bookmarks.filter((b) => b.post_id !== postId);
    store.save();

    return sendJson(res, 200, { deleted: true, id: postId });
  }, { auth: true });

  router.post('/api/posts/:id/like', (req, res) => {
    const postId = Number(req.params.id);
    if (!store.state.posts.some((p) => p.id === postId)) {
      return sendJson(res, 404, { error: 'Post not found.' });
    }

    const idx = store.state.likes.findIndex(
      (l) => l.post_id === postId && l.user_id === req.user.id
    );
    let liked = false;
    if (idx !== -1) {
      store.state.likes.splice(idx, 1);
      liked = false;
    } else {
      store.state.likes.push({ post_id: postId, user_id: req.user.id });
      liked = true;
    }

    store.save();
    return sendJson(res, 200, {
      liked,
      likes_count: store.state.likes.filter((l) => l.post_id === postId).length
    });
  }, { auth: true });

  router.post('/api/posts/:id/bookmark', (req, res) => {
    const postId = Number(req.params.id);
    if (!store.state.posts.some((p) => p.id === postId)) {
      return sendJson(res, 404, { error: 'Post not found.' });
    }

    const idx = store.state.bookmarks.findIndex(
      (b) => b.post_id === postId && b.user_id === req.user.id
    );
    let bookmarked = false;
    if (idx !== -1) {
      store.state.bookmarks.splice(idx, 1);
      bookmarked = false;
    } else {
      store.state.bookmarks.push({ post_id: postId, user_id: req.user.id });
      bookmarked = true;
    }

    store.save();
    return sendJson(res, 200, { bookmarked });
  }, { auth: true });

  router.get('/api/posts/:id/comments', (req, res) => {
    const postId = Number(req.params.id);
    const comments = store.state.comments
      .filter((c) => c.post_id === postId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id - b.id)
      .map((c) => {
        const u = store.state.users.find((usr) => usr.id === c.user_id);
        return {
          ...c,
          username: u ? u.username : 'member',
          display_name: u ? u.display_name : 'Member',
          avatar_color: u ? u.avatar_color : '#2F5D50'
        };
      });

    sendJson(res, 200, { comments });
  });

  router.post('/api/posts/:id/comments', (req, res) => {
    const postId = Number(req.params.id);
    if (!store.state.posts.some((p) => p.id === postId)) {
      return sendJson(res, 404, { error: 'Post not found.' });
    }

    const cleanContent = req.body.content ? String(req.body.content).trim() : '';
    if (!cleanContent || cleanContent.length > 500) {
      return sendJson(res, 400, { error: 'Comment must be 1–500 characters.' });
    }

    const nextId = (store.state.counters.comment || store.state.comments.length) + 1;
    store.state.counters.comment = nextId;

    const comment = {
      id: nextId,
      post_id: postId,
      user_id: req.user.id,
      content: cleanContent,
      created_at: new Date().toISOString()
    };

    store.state.comments.push(comment);
    store.save();

    return sendJson(res, 201, {
      comment: {
        ...comment,
        username: req.user.username,
        display_name: req.user.display_name,
        avatar_color: req.user.avatar_color
      },
      comments_count: store.state.comments.filter((c) => c.post_id === postId).length
    });
  }, { auth: true });

  router.delete('/api/posts/:postId/comments/:commentId', (req, res) => {
    const postId = Number(req.params.postId);
    const commentId = Number(req.params.commentId);
    const idx = store.state.comments.findIndex((c) => c.id === commentId && c.post_id === postId);

    if (idx === -1) return sendJson(res, 404, { error: 'Comment not found.' });
    if (store.state.comments[idx].user_id !== req.user.id) {
      return sendJson(res, 403, { error: 'You can only delete your own comments.' });
    }

    store.state.comments.splice(idx, 1);
    store.save();

    return sendJson(res, 200, {
      deleted: true,
      comments_count: store.state.comments.filter((c) => c.post_id === postId).length
    });
  }, { auth: true });
}

module.exports = { registerApiRoutes };
