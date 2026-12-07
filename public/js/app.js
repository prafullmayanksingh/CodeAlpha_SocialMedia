/**
 * Commons — Frontend Client
 * Vanilla JavaScript SPA client communicating with the Express REST API via relative URLs.
 */

const TOKEN_STORAGE_KEY = 'commons_auth_token';

const state = {
  token: localStorage.getItem(TOKEN_STORAGE_KEY) || null,
  currentUser: null,
  view: 'all',          // 'all' | 'following' | 'bookmarks' | 'profile'
  profileUsername: null,
  activeTag: 'all',
  searchQuery: '',
  authMode: 'login',
  openComments: new Set()
};

/* ==========================================================================
   Utility Helpers
   ========================================================================== */

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatRelativeTime(isoString) {
  if (!isoString) return 'just now';
  const normalized = isoString.includes('T') ? isoString : `${isoString.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return isoString;

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return 'just now';
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
  if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 604800) return `${Math.floor(diffSeconds / 86400)}d ago`;

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

let toastTimer = null;
function showToast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add('hidden');
  }, 2800);
}

async function apiFetch(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(endpoint, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong.');
    error.status = response.status;
    throw error;
  }
  return data;
}

/* ==========================================================================
   Auth Session Management
   ========================================================================== */

async function loadCurrentSession() {
  if (!state.token) {
    state.currentUser = null;
    return;
  }

  try {
    const data = await apiFetch('/api/auth/me');
    state.currentUser = data.user;
  } catch (_err) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    state.token = null;
    state.currentUser = null;
  }
}

function setSession(token, user) {
  state.token = token;
  state.currentUser = user;
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
}

function clearSession() {
  state.token = null;
  state.currentUser = null;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  if (state.view === 'following' || state.view === 'bookmarks') {
    state.view = 'all';
  }
}

/* ==========================================================================
   Rendering: Header, Session Sidebar, Composer
   ========================================================================== */

function renderMasthead() {
  const container = document.getElementById('mastheadActions');

  if (state.currentUser) {
    const u = state.currentUser;
    container.innerHTML = `
      <button type="button" class="user-pill" id="headerProfileBtn" title="View your profile">
        <span class="avatar avatar-sm" style="background:${escapeHtml(u.avatar_color)}">${escapeHtml(getInitials(u.display_name))}</span>
        <span>${escapeHtml(u.display_name)}</span>
      </button>
      <button type="button" class="btn btn-quiet btn-sm" id="logoutBtn">Sign out</button>
    `;

    document.getElementById('headerProfileBtn').addEventListener('click', () => {
      openProfile(u.username);
    });

    document.getElementById('logoutBtn').addEventListener('click', () => {
      clearSession();
      renderAll();
      showToast('Signed out.');
    });
  } else {
    container.innerHTML = `
      <button type="button" class="btn btn-quiet btn-sm" id="openLoginBtn">Sign In</button>
      <button type="button" class="btn btn-primary btn-sm" id="openRegisterBtn">Join Commons</button>
    `;

    document.getElementById('openLoginBtn').addEventListener('click', () => openAuthModal('login'));
    document.getElementById('openRegisterBtn').addEventListener('click', () => openAuthModal('register'));
  }
}

function renderSessionCard() {
  const card = document.getElementById('sessionCard');

  if (state.currentUser) {
    const u = state.currentUser;
    card.innerHTML = `
      <div class="session-summary">
        <span class="avatar" style="background:${escapeHtml(u.avatar_color)}">${escapeHtml(getInitials(u.display_name))}</span>
        <div class="session-meta">
          <strong>${escapeHtml(u.display_name)}</strong>
          <span class="muted-small">@${escapeHtml(u.username)}</span>
        </div>
      </div>
      <div class="session-stats-grid">
        <div class="stat-cell">
          <strong>${Number(u.posts_count || 0)}</strong>
          <span>Notes</span>
        </div>
        <div class="stat-cell">
          <strong>${Number(u.followers_count || 0)}</strong>
          <span>Followers</span>
        </div>
        <div class="stat-cell">
          <strong>${Number(u.following_count || 0)}</strong>
          <span>Following</span>
        </div>
      </div>
      <button type="button" class="btn btn-outline btn-sm btn-block" id="sidebarEditProfileBtn">Edit Profile</button>
    `;

    document.getElementById('sidebarEditProfileBtn').addEventListener('click', openEditProfileModal);
  } else {
    card.innerHTML = `
      <h2 class="side-card-title">Welcome to Commons</h2>
      <p class="muted-small" style="margin-bottom:12px;">
        Sign in to publish notes, follow peers, and join discussions. Or try a demo member account with one click:
      </p>
      <div class="demo-chip-row" style="margin-bottom:12px;">
        <button type="button" class="demo-chip sidebar-demo" data-demo-user="aarav_mehta">@aarav_mehta</button>
        <button type="button" class="demo-chip sidebar-demo" data-demo-user="naina_rao">@naina_rao</button>
      </div>
      <button type="button" class="btn btn-primary btn-sm btn-block" id="sidebarJoinBtn">Create an Account</button>
    `;

    document.getElementById('sidebarJoinBtn').addEventListener('click', () => openAuthModal('register'));
    card.querySelectorAll('.sidebar-demo').forEach((btn) => {
      btn.addEventListener('click', () => quickDemoLogin(btn.dataset.demoUser));
    });
  }
}

function renderComposer() {
  const section = document.getElementById('composerSection');

  // Hide composer when viewing another member's profile
  if (state.view === 'profile') {
    section.classList.add('hidden');
    return;
  }
  section.classList.remove('hidden');

  if (!state.currentUser) {
    section.innerHTML = `
      <div class="guest-banner">
        <div>
          <h3>Share what you are building or reading</h3>
          <p>Sign in or pick a demo account to post notes, like updates, and comment.</p>
        </div>
        <button type="button" class="btn btn-primary" id="bannerSignInBtn">Sign In</button>
      </div>
    `;
    document.getElementById('bannerSignInBtn').addEventListener('click', () => openAuthModal('login'));
    return;
  }

  const u = state.currentUser;
  section.innerHTML = `
    <form id="composerForm">
      <div class="composer-top">
        <span class="avatar" style="background:${escapeHtml(u.avatar_color)}">${escapeHtml(getInitials(u.display_name))}</span>
        <div class="composer-fields">
          <textarea
            id="postContentInput"
            class="composer-textarea"
            maxlength="1000"
            placeholder="Write a short note, share an engineering lesson, or start a discussion..."
            required
          ></textarea>
          <div class="composer-image-row hidden" id="imageInputRow">
            <input type="url" id="postImageInput" placeholder="Optional image URL (https://...)" />
          </div>
        </div>
      </div>
      <div class="composer-footer">
        <div class="composer-controls">
          <select id="postTagSelect" class="tag-select" aria-label="Post topic">
            <option value="general"># general</option>
            <option value="engineering"># engineering</option>
            <option value="design"># design</option>
            <option value="craft"># craft</option>
            <option value="books"># books</option>
            <option value="notes"># notes</option>
          </select>
          <button type="button" class="btn btn-quiet btn-sm" id="toggleImageFieldBtn">+ Image link</button>
        </div>
        <div>
          <span class="char-counter" id="charCounter">0 / 1000</span>
          <button type="submit" class="btn btn-primary" id="publishPostBtn">Publish Note</button>
        </div>
      </div>
    </form>
  `;

  const textarea = document.getElementById('postContentInput');
  const counter = document.getElementById('charCounter');
  const imageRow = document.getElementById('imageInputRow');

  textarea.addEventListener('input', () => {
    counter.textContent = `${textarea.value.length} / 1000`;
  });

  document.getElementById('toggleImageFieldBtn').addEventListener('click', () => {
    imageRow.classList.toggle('hidden');
  });

  document.getElementById('composerForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = textarea.value.trim();
    if (!content) return;

    const tag = document.getElementById('postTagSelect').value;
    const imageUrl = document.getElementById('postImageInput').value.trim();
    const btn = document.getElementById('publishPostBtn');

    btn.disabled = true;
    btn.textContent = 'Publishing...';

    try {
      await apiFetch('/api/posts', {
        method: 'POST',
        body: JSON.stringify({ content, tag, imageUrl })
      });
      textarea.value = '';
      document.getElementById('postImageInput').value = '';
      counter.textContent = '0 / 1000';
      imageRow.classList.add('hidden');
      await loadCurrentSession();
      renderSessionCard();
      await loadFeed();
      showToast('Note published.');
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Publish Note';
    }
  });
}

/* ==========================================================================
   Rendering: Suggested Directory & Profiles
   ========================================================================== */

async function loadSuggestedMembers() {
  const container = document.getElementById('suggestedMembers');
  try {
    const data = await apiFetch('/api/users/suggested');
    if (!data.users || data.users.length === 0) {
      container.innerHTML = '<p class="muted-small">No other members yet.</p>';
      return;
    }

    container.innerHTML = data.users
      .slice(0, 5)
      .map(
        (member) => `
        <div class="member-row">
          <div class="member-info">
            <span class="avatar avatar-sm" style="background:${escapeHtml(member.avatar_color)}">${escapeHtml(getInitials(member.display_name))}</span>
            <div class="member-text">
              <button type="button" class="author-link member-open-btn" data-username="${escapeHtml(member.username)}">
                <strong>${escapeHtml(member.display_name)}</strong>
              </button>
              <span>@${escapeHtml(member.username)}</span>
            </div>
          </div>
          <button
            type="button"
            class="btn ${member.is_following ? 'btn-quiet' : 'btn-outline'} btn-sm follow-toggle-btn"
            data-username="${escapeHtml(member.username)}"
          >
            ${member.is_following ? 'Following' : 'Follow'}
          </button>
        </div>
      `
      )
      .join('');

    container.querySelectorAll('.member-open-btn').forEach((btn) => {
      btn.addEventListener('click', () => openProfile(btn.dataset.username));
    });

    container.querySelectorAll('.follow-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleFollowToggle(btn.dataset.username));
    });
  } catch (_err) {
    container.innerHTML = '<p class="muted-small">Could not load members.</p>';
  }
}

async function handleFollowToggle(username) {
  if (!state.currentUser) {
    openAuthModal('login');
    return;
  }

  try {
    const res = await apiFetch(`/api/users/${encodeURIComponent(username)}/follow`, {
      method: 'POST'
    });
    await loadCurrentSession();
    renderSessionCard();
    await loadSuggestedMembers();

    if (state.view === 'profile' && state.profileUsername && state.profileUsername.toLowerCase() === username.toLowerCase()) {
      await renderProfileSheet(state.profileUsername);
    }
    if (state.view === 'following') {
      await loadFeed();
    }

    showToast(res.following ? `Following @${username}` : `Unfollowed @${username}`);
  } catch (err) {
    showToast(err.message);
  }
}

async function renderProfileSheet(username) {
  const sheet = document.getElementById('profileSheet');
  sheet.classList.remove('hidden');
  sheet.innerHTML = '<p class="muted-small">Loading profile...</p>';

  try {
    const data = await apiFetch(`/api/users/${encodeURIComponent(username)}`);
    const p = data.profile;

    let actionButtonHtml = '';
    if (p.is_self) {
      actionButtonHtml = `<button type="button" class="btn btn-outline btn-sm" id="profileEditBtn">Edit Profile</button>`;
    } else {
      actionButtonHtml = `
        <button type="button" class="btn ${p.is_following ? 'btn-quiet' : 'btn-primary'} btn-sm" id="profileFollowBtn">
          ${p.is_following ? 'Following' : 'Follow'}
        </button>
      `;
    }

    const joinedDate = new Date(
      p.created_at.includes('T') ? p.created_at : `${p.created_at.replace(' ', 'T')}Z`
    ).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

    sheet.innerHTML = `
      <div class="profile-top">
        <div class="profile-identity">
          <span class="avatar avatar-lg" style="background:${escapeHtml(p.avatar_color)}">${escapeHtml(getInitials(p.display_name))}</span>
          <div>
            <h2 class="profile-name">${escapeHtml(p.display_name)}</h2>
            <p class="profile-handle">@${escapeHtml(p.username)}</p>
          </div>
        </div>
        <div>${actionButtonHtml}</div>
      </div>

      ${p.bio ? `<p class="profile-bio">${escapeHtml(p.bio)}</p>` : `<p class="profile-bio muted-small">No bio written yet.</p>`}

      <div class="profile-details">
        ${p.location ? `<span>Location: ${escapeHtml(p.location)}</span>` : ''}
        ${p.website ? `<span>Web: <a href="${p.website.startsWith('http') ? escapeHtml(p.website) : `https://${escapeHtml(p.website)}`}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.website)}</a></span>` : ''}
        <span>Joined ${escapeHtml(joinedDate)}</span>
      </div>

      <div class="profile-stats">
        <span><strong>${Number(p.posts_count)}</strong> Notes</span>
        <span><strong>${Number(p.followers_count)}</strong> Followers</span>
        <span><strong>${Number(p.following_count)}</strong> Following</span>
      </div>
    `;

    if (p.is_self) {
      document.getElementById('profileEditBtn').addEventListener('click', openEditProfileModal);
    } else {
      document.getElementById('profileFollowBtn').addEventListener('click', () => handleFollowToggle(p.username));
    }
  } catch (err) {
    sheet.innerHTML = `<p class="muted-small">${escapeHtml(err.message)}</p>`;
  }
}

/* ==========================================================================
   Rendering: Posts Stream & Comments
   ========================================================================== */

function updateStreamHeader() {
  const titleEl = document.getElementById('streamTitle');
  const subtitleEl = document.getElementById('streamSubtitle');
  const clearBtn = document.getElementById('clearFilterBtn');

  let hasFilter = state.activeTag !== 'all' || Boolean(state.searchQuery);

  if (state.view === 'profile' && state.profileUsername) {
    titleEl.textContent = `Notes by @${state.profileUsername}`;
    subtitleEl.textContent = 'Published posts in reverse chronological order';
  } else if (state.view === 'following') {
    titleEl.textContent = 'Following Feed';
    subtitleEl.textContent = 'Recent notes from people you follow';
  } else if (state.view === 'bookmarks') {
    titleEl.textContent = 'Saved Notes';
    subtitleEl.textContent = 'Posts you bookmarked for reference';
  } else if (state.searchQuery) {
    titleEl.textContent = `Search: "${state.searchQuery}"`;
    subtitleEl.textContent = 'Matching notes and authors';
  } else if (state.activeTag !== 'all') {
    titleEl.textContent = `Topic: #${state.activeTag}`;
    subtitleEl.textContent = `Notes filed under #${state.activeTag}`;
  } else {
    titleEl.textContent = 'Recent Notes';
    subtitleEl.textContent = 'Chronological updates from everyone on Commons';
  }

  clearBtn.classList.toggle('hidden', !hasFilter && state.view !== 'profile');
}

async function loadFeed() {
  updateStreamHeader();

  const listEl = document.getElementById('postsList');

  if ((state.view === 'following' || state.view === 'bookmarks') && !state.currentUser) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>Sign in required</h3>
        <p>Please sign in to view your ${state.view === 'following' ? 'following stream' : 'saved notes'}.</p>
        <button type="button" class="btn btn-primary btn-sm" id="emptySignInBtn" style="margin-top:10px;">Sign In</button>
      </div>
    `;
    document.getElementById('emptySignInBtn').addEventListener('click', () => openAuthModal('login'));
    return;
  }

  const params = new URLSearchParams();
  if (state.view === 'profile' && state.profileUsername) {
    params.set('username', state.profileUsername);
  } else {
    params.set('feed', state.view);
  }

  if (state.activeTag && state.activeTag !== 'all') {
    params.set('tag', state.activeTag);
  }
  if (state.searchQuery) {
    params.set('q', state.searchQuery);
  }

  try {
    const data = await apiFetch(`/api/posts?${params.toString()}`);
    renderPostsList(data.posts || []);
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function renderPostsList(posts) {
  const listEl = document.getElementById('postsList');

  if (!posts.length) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>Nothing here yet</h3>
        <p class="muted-small">No notes match the current view or topic filter.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = posts
    .map((post) => {
      const isOwner = state.currentUser && state.currentUser.id === post.user_id;
      const isCommentsOpen = state.openComments.has(post.id);

      return `
        <article class="post-card" data-post-id="${post.id}">
          <div class="post-header">
            <div class="post-author">
              <span class="avatar" style="background:${escapeHtml(post.avatar_color)}">${escapeHtml(getInitials(post.display_name))}</span>
              <div>
                <button type="button" class="author-link post-author-btn" data-username="${escapeHtml(post.username)}">
                  <span class="author-name">${escapeHtml(post.display_name)}</span>
                </button>
                <span class="author-meta">@${escapeHtml(post.username)} &middot; ${escapeHtml(formatRelativeTime(post.created_at))}</span>
              </div>
            </div>
            <div class="post-header-right">
              <button type="button" class="post-tag" data-tag="${escapeHtml(post.tag)}">#${escapeHtml(post.tag)}</button>
            </div>
          </div>

          <div class="post-body">${escapeHtml(post.content)}</div>

          ${
            post.image_url
              ? `<div class="post-media"><img src="${escapeHtml(post.image_url)}" alt="Post attachment" loading="lazy" /></div>`
              : ''
          }

          <div class="post-actions">
            <div class="action-group">
              <button type="button" class="action-btn like-btn ${post.is_liked ? 'liked' : ''}" data-post-id="${post.id}">
                <svg class="icon-sm" viewBox="0 0 20 20" fill="${post.is_liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6">
                  <path d="M10 16.5s-6-3.9-6-8.2A3.4 3.4 0 0 1 7.4 5c1.1 0 2.1.5 2.6 1.4.5-.9 1.5-1.4 2.6-1.4A3.4 3.4 0 0 1 16 8.3c0 4.3-6 8.2-6 8.2z" stroke-linejoin="round"></path>
                </svg>
                <span class="like-count">${Number(post.likes_count)}</span>
              </button>

              <button type="button" class="action-btn comment-toggle-btn" data-post-id="${post.id}">
                <svg class="icon-sm" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6">
                  <path d="M4 4.5h12a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1H8l-4 3v-3H4a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1z" stroke-linejoin="round"></path>
                </svg>
                <span class="comment-count">${Number(post.comments_count)}</span>
              </button>

              <button type="button" class="action-btn bookmark-btn ${post.is_bookmarked ? 'bookmarked' : ''}" data-post-id="${post.id}" title="Save note">
                <svg class="icon-sm" viewBox="0 0 20 20" fill="${post.is_bookmarked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6">
                  <path d="M5.5 3.5h9a1 1 0 0 1 1 1v12l-5.5-3.2L4.5 16.5v-12a1 1 0 0 1 1-1z" stroke-linejoin="round"></path>
                </svg>
                <span>${post.is_bookmarked ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            ${
              isOwner
                ? `<button type="button" class="action-btn danger delete-post-btn" data-post-id="${post.id}">Delete</button>`
                : ''
            }
          </div>

          <div class="comments-drawer ${isCommentsOpen ? '' : 'hidden'}" id="commentsDrawer-${post.id}">
            <div class="comments-list" id="commentsList-${post.id}"></div>
            <form class="comment-form" data-post-id="${post.id}">
              <input
                type="text"
                placeholder="${state.currentUser ? 'Write a reply...' : 'Sign in to reply...'}"
                maxlength="500"
                ${state.currentUser ? '' : 'disabled'}
              />
              <button type="submit" class="btn btn-outline btn-sm" ${state.currentUser ? '' : 'disabled'}>Reply</button>
            </form>
          </div>
        </article>
      `;
    })
    .join('');

  // Attach post card event listeners
  listEl.querySelectorAll('.post-author-btn').forEach((btn) => {
    btn.addEventListener('click', () => openProfile(btn.dataset.username));
  });

  listEl.querySelectorAll('.post-tag').forEach((btn) => {
    btn.addEventListener('click', () => {
      setTopicFilter(btn.dataset.tag);
    });
  });

  listEl.querySelectorAll('.like-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleLikeToggle(Number(btn.dataset.postId), btn));
  });

  listEl.querySelectorAll('.bookmark-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleBookmarkToggle(Number(btn.dataset.postId), btn));
  });

  listEl.querySelectorAll('.comment-toggle-btn').forEach((btn) => {
    btn.addEventListener('click', () => toggleCommentsDrawer(Number(btn.dataset.postId)));
  });

  listEl.querySelectorAll('.delete-post-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleDeletePost(Number(btn.dataset.postId)));
  });

  listEl.querySelectorAll('.comment-form').forEach((form) => {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      handleCreateComment(Number(form.dataset.postId), form);
    });
  });

  // Reload open comment drawers
  state.openComments.forEach((postId) => {
    if (document.getElementById(`commentsList-${postId}`)) {
      loadCommentsForPost(postId);
    }
  });
}

async function handleLikeToggle(postId, buttonEl) {
  if (!state.currentUser) {
    openAuthModal('login');
    return;
  }

  try {
    const res = await apiFetch(`/api/posts/${postId}/like`, { method: 'POST' });
    buttonEl.classList.toggle('liked', res.liked);
    buttonEl.querySelector('.like-count').textContent = res.likes_count;
    const svg = buttonEl.querySelector('svg');
    svg.setAttribute('fill', res.liked ? 'currentColor' : 'none');
  } catch (err) {
    showToast(err.message);
  }
}

async function handleBookmarkToggle(postId, buttonEl) {
  if (!state.currentUser) {
    openAuthModal('login');
    return;
  }

  try {
    const res = await apiFetch(`/api/posts/${postId}/bookmark`, { method: 'POST' });
    buttonEl.classList.toggle('bookmarked', res.bookmarked);
    buttonEl.querySelector('span').textContent = res.bookmarked ? 'Saved' : 'Save';
    buttonEl.querySelector('svg').setAttribute('fill', res.bookmarked ? 'currentColor' : 'none');

    if (state.view === 'bookmarks' && !res.bookmarked) {
      await loadFeed();
    }
  } catch (err) {
    showToast(err.message);
  }
}

async function handleDeletePost(postId) {
  try {
    await apiFetch(`/api/posts/${postId}`, { method: 'DELETE' });
    state.openComments.delete(postId);
    await loadCurrentSession();
    renderSessionCard();
    await loadFeed();
    showToast('Post deleted.');
  } catch (err) {
    showToast(err.message);
  }
}

async function toggleCommentsDrawer(postId) {
  const drawer = document.getElementById(`commentsDrawer-${postId}`);
  if (!drawer) return;

  if (state.openComments.has(postId)) {
    state.openComments.delete(postId);
    drawer.classList.add('hidden');
  } else {
    state.openComments.add(postId);
    drawer.classList.remove('hidden');
    await loadCommentsForPost(postId);
  }
}

async function loadCommentsForPost(postId) {
  const listEl = document.getElementById(`commentsList-${postId}`);
  if (!listEl) return;

  try {
    const data = await apiFetch(`/api/posts/${postId}/comments`);
    const comments = data.comments || [];

    if (!comments.length) {
      listEl.innerHTML = '<p class="muted-small">No replies yet. Start the conversation below.</p>';
      return;
    }

    listEl.innerHTML = comments
      .map((c) => {
        const canDelete = state.currentUser && state.currentUser.id === c.user_id;
        return `
          <div class="comment-item">
            <div class="comment-top">
              <div class="comment-author">
                <span class="avatar avatar-sm" style="background:${escapeHtml(c.avatar_color)}">${escapeHtml(getInitials(c.display_name))}</span>
                <button type="button" class="author-link comment-author-btn" data-username="${escapeHtml(c.username)}">
                  <strong>${escapeHtml(c.display_name)}</strong>
                </button>
                <span class="comment-time">${escapeHtml(formatRelativeTime(c.created_at))}</span>
              </div>
              ${
                canDelete
                  ? `<button type="button" class="comment-delete" data-post-id="${postId}" data-comment-id="${c.id}">Remove</button>`
                  : ''
              }
            </div>
            <p class="comment-text">${escapeHtml(c.content)}</p>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('.comment-author-btn').forEach((btn) => {
      btn.addEventListener('click', () => openProfile(btn.dataset.username));
    });

    listEl.querySelectorAll('.comment-delete').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await apiFetch(
            `/api/posts/${btn.dataset.postId}/comments/${btn.dataset.commentId}`,
            { method: 'DELETE' }
          );
          updatePostCommentCount(Number(btn.dataset.postId), res.comments_count);
          await loadCommentsForPost(Number(btn.dataset.postId));
        } catch (err) {
          showToast(err.message);
        }
      });
    });
  } catch (_err) {
    listEl.innerHTML = '<p class="muted-small">Could not load comments.</p>';
  }
}

async function handleCreateComment(postId, formEl) {
  if (!state.currentUser) {
    openAuthModal('login');
    return;
  }

  const input = formEl.querySelector('input');
  const content = input.value.trim();
  if (!content) return;

  try {
    const res = await apiFetch(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content })
    });
    input.value = '';
    updatePostCommentCount(postId, res.comments_count);
    await loadCommentsForPost(postId);
  } catch (err) {
    showToast(err.message);
  }
}

function updatePostCommentCount(postId, count) {
  const card = document.querySelector(`.post-card[data-post-id="${postId}"]`);
  if (!card) return;
  const counter = card.querySelector('.comment-count');
  if (counter) counter.textContent = count;
}

/* ==========================================================================
   Navigation & View Switching
   ========================================================================== */

function updateNavActiveStates() {
  document.querySelectorAll('.nav-link').forEach((btn) => {
    const btnView = btn.dataset.view;
    const isMyProfile =
      btnView === 'my-profile' &&
      state.view === 'profile' &&
      state.currentUser &&
      state.profileUsername === state.currentUser.username;

    btn.classList.toggle('active', btnView === state.view || isMyProfile);
  });

  document.querySelectorAll('.topic-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.tag === state.activeTag);
  });
}

async function switchView(viewName) {
  if (viewName === 'my-profile') {
    if (!state.currentUser) {
      openAuthModal('login');
      return;
    }
    await openProfile(state.currentUser.username);
    return;
  }

  state.view = viewName;
  state.profileUsername = null;
  document.getElementById('profileSheet').classList.add('hidden');
  updateNavActiveStates();
  renderComposer();
  await loadFeed();
}

async function openProfile(username) {
  state.view = 'profile';
  state.profileUsername = username;
  state.activeTag = 'all';
  updateNavActiveStates();
  renderComposer();
  await renderProfileSheet(username);
  await loadFeed();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function setTopicFilter(tag) {
  state.activeTag = tag;
  if (state.view === 'profile') {
    state.view = 'all';
    state.profileUsername = null;
    document.getElementById('profileSheet').classList.add('hidden');
    renderComposer();
  }
  updateNavActiveStates();
  await loadFeed();
}

/* ==========================================================================
   Modals: Auth & Edit Profile
   ========================================================================== */

function openAuthModal(mode = 'login') {
  state.authMode = mode;
  const modal = document.getElementById('authModal');
  const title = document.getElementById('authModalTitle');
  const nameGroup = document.getElementById('registerNameGroup');
  const usernameGroup = document.getElementById('registerUsernameGroup');
  const identifierLabel = document.getElementById('authIdentifierLabel');
  const identifierInput = document.getElementById('authIdentifier');
  const submitBtn = document.getElementById('authSubmitBtn');
  const errorBox = document.getElementById('authError');

  errorBox.classList.add('hidden');

  document.querySelectorAll('.auth-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.authMode === mode);
  });

  if (mode === 'register') {
    title.textContent = 'Create your Commons account';
    nameGroup.classList.remove('hidden');
    usernameGroup.classList.remove('hidden');
    identifierLabel.textContent = 'Email Address';
    identifierInput.placeholder = 'you@example.com';
    submitBtn.textContent = 'Create Account';
  } else {
    title.textContent = 'Sign in to Commons';
    nameGroup.classList.add('hidden');
    usernameGroup.classList.add('hidden');
    identifierLabel.textContent = 'Username or Email';
    identifierInput.placeholder = 'aarav_mehta or aarav@example.com';
    submitBtn.textContent = 'Sign In';
  }

  modal.classList.remove('hidden');
}

function closeAuthModal() {
  document.getElementById('authModal').classList.add('hidden');
}

async function quickDemoLogin(username) {
  try {
    const data = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: username, password: 'password123' })
    });
    setSession(data.token, data.user);
    closeAuthModal();
    await renderAll();
    showToast(`Signed in as @${data.user.username}`);
  } catch (err) {
    showToast(err.message);
  }
}

function openEditProfileModal() {
  if (!state.currentUser) return;
  const u = state.currentUser;

  document.getElementById('editDisplayName').value = u.display_name || '';
  document.getElementById('editBio').value = u.bio || '';
  document.getElementById('editLocation').value = u.location || '';
  document.getElementById('editWebsite').value = u.website || '';
  document.getElementById('editAvatarColor').value = u.avatar_color || '#2F5D50';
  document.getElementById('editProfileError').classList.add('hidden');

  document.querySelectorAll('.color-swatch').forEach((swatch) => {
    swatch.classList.toggle('selected', swatch.dataset.color === (u.avatar_color || '#2F5D50'));
  });

  document.getElementById('editProfileModal').classList.remove('hidden');
}

function closeEditProfileModal() {
  document.getElementById('editProfileModal').classList.add('hidden');
}

/* ==========================================================================
   Top-Level Initialization & Event Wiring
   ========================================================================== */

async function renderAll() {
  renderMasthead();
  renderSessionCard();
  renderComposer();
  updateNavActiveStates();
  await Promise.all([
    loadSuggestedMembers(),
    state.view === 'profile' && state.profileUsername
      ? renderProfileSheet(state.profileUsername)
      : Promise.resolve(),
    loadFeed()
  ]);
}

function bindStaticEvents() {
  // Brand reset
  document.getElementById('navBrand').addEventListener('click', (e) => {
    e.preventDefault();
    state.activeTag = 'all';
    state.searchQuery = '';
    document.getElementById('searchInput').value = '';
    switchView('all');
  });

  // Left navigation buttons
  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  // Topic filter chips
  document.querySelectorAll('.topic-chip').forEach((chip) => {
    chip.addEventListener('click', () => setTopicFilter(chip.dataset.tag));
  });

  // Clear filter button
  document.getElementById('clearFilterBtn').addEventListener('click', () => {
    state.activeTag = 'all';
    state.searchQuery = '';
    document.getElementById('searchInput').value = '';
    switchView('all');
  });

  // Search box (debounced)
  let searchTimer = null;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.searchQuery = e.target.value.trim();
      if (state.view === 'profile') {
        state.view = 'all';
        state.profileUsername = null;
        document.getElementById('profileSheet').classList.add('hidden');
        renderComposer();
      }
      loadFeed();
    }, 260);
  });

  // Auth modal controls
  document.getElementById('closeAuthModal').addEventListener('click', closeAuthModal);
  document.getElementById('authModal').addEventListener('click', (e) => {
    if (e.target.id === 'authModal') closeAuthModal();
  });

  document.querySelectorAll('.auth-tab').forEach((tab) => {
    tab.addEventListener('click', () => openAuthModal(tab.dataset.authMode));
  });

  document.querySelectorAll('.demo-login-box .demo-chip').forEach((chip) => {
    chip.addEventListener('click', () => quickDemoLogin(chip.dataset.demoUser));
  });

  document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = document.getElementById('authError');
    errorBox.classList.add('hidden');

    const identifier = document.getElementById('authIdentifier').value.trim();
    const password = document.getElementById('authPassword').value;

    try {
      let data;
      if (state.authMode === 'register') {
        const displayName = document.getElementById('authDisplayName').value.trim();
        const username = document.getElementById('authUsername').value.trim();
        data = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            displayName,
            username,
            email: identifier,
            password
          })
        });
      } else {
        data = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password })
        });
      }

      setSession(data.token, data.user);
      document.getElementById('authForm').reset();
      closeAuthModal();
      await renderAll();
      showToast(`Welcome, ${data.user.display_name}!`);
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
    }
  });

  // Edit profile modal controls
  document.getElementById('closeEditProfileModal').addEventListener('click', closeEditProfileModal);
  document.getElementById('cancelEditProfile').addEventListener('click', closeEditProfileModal);
  document.getElementById('editProfileModal').addEventListener('click', (e) => {
    if (e.target.id === 'editProfileModal') closeEditProfileModal();
  });

  document.querySelectorAll('.color-swatch').forEach((swatch) => {
    swatch.addEventListener('click', () => {
      document.getElementById('editAvatarColor').value = swatch.dataset.color;
      document.querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('selected'));
      swatch.classList.add('selected');
    });
  });

  document.getElementById('editProfileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errorBox = document.getElementById('editProfileError');
    errorBox.classList.add('hidden');

    try {
      const payload = {
        displayName: document.getElementById('editDisplayName').value.trim(),
        bio: document.getElementById('editBio').value.trim(),
        location: document.getElementById('editLocation').value.trim(),
        website: document.getElementById('editWebsite').value.trim(),
        avatarColor: document.getElementById('editAvatarColor').value
      };

      const data = await apiFetch('/api/users/me', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });

      state.currentUser = data.user;
      closeEditProfileModal();
      await renderAll();
      showToast('Profile updated.');
    } catch (err) {
      errorBox.textContent = err.message;
      errorBox.classList.remove('hidden');
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  bindStaticEvents();
  await loadCurrentSession();
  await renderAll();
});
