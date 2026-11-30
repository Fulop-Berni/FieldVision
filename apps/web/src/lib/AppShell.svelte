<script lang="ts">
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import { roleInitials, roleLabel } from './authApi'
  import { authStore } from './authStore.svelte'
  import { getUnreadCount } from './notificationsApi'
  import ProfileEditDialog from './forms/ProfileEditDialog.svelte'

  let { children } = $props()

  const path = $derived(page.url.pathname)

  let unreadCount = $state(0)

  async function refreshUnread(): Promise<void> {
    if (!authStore.user) {
      unreadCount = 0
      return
    }
    try {
      const { count } = await getUnreadCount()
      unreadCount = count
    } catch {
      unreadCount = 0
    }
  }

  onMount(() => {
    void refreshUnread()
    const id = window.setInterval(() => void refreshUnread(), 30_000)
    return () => window.clearInterval(id)
  })

  $effect(() => {
    // Refresh whenever the route changes (e.g. after marking notifications read)
    void path
    void refreshUnread()
  })

  const isMap = $derived(path === '/map' || path.startsWith('/map/'))

  type NavId =
    | 'dashboard'
    | 'map'
    | 'fields'
    | 'machinery'
    | 'operations'
    | 'ledger'
    | 'workers'
    | 'tipusok'

  const activeNav = $derived.by((): NavId => {
    if (path.startsWith('/map')) return 'map'
    if (path.startsWith('/fields')) return 'fields'
    if (path.startsWith('/machinery')) return 'machinery'
    if (path.startsWith('/operations')) return 'operations'
    if (path.startsWith('/ledger')) return 'ledger'
    if (path.startsWith('/workers')) return 'workers'
    if (path.startsWith('/tipusok')) return 'tipusok'
    return 'dashboard'
  })

  type NavItem = { id: NavId; href: string; label: string; icon: string }
  const nav = $derived.by((): NavItem[] => {
    const base: NavItem[] = [
      { id: 'dashboard', href: '/', label: 'Irányítópult', icon: '◉' },
      { id: 'map', href: '/map', label: 'Térkép', icon: '▦' },
      { id: 'fields', href: '/fields', label: 'Területek', icon: '▣' },
      { id: 'machinery', href: '/machinery', label: 'Géppark', icon: '⚙' },
      { id: 'operations', href: '/operations', label: 'Műveletek', icon: '☷' },
      {
        id: 'ledger',
        href: '/ledger',
        label: 'Kripto napló',
        icon: '⛓',
      },
    ]
    if (authStore.user?.role === 'owner') {
      base.push({
        id: 'workers',
        href: '/workers',
        label: 'Munkások',
        icon: '👥',
      })
      base.push({
        id: 'tipusok',
        href: '/tipusok',
        label: 'Típusok',
        icon: '◆',
      })
    }
    return base
  })

  const userName = $derived(authStore.user?.name ?? '—')
  const userRole = $derived(
    authStore.user ? roleLabel(authStore.user.role) : '',
  )
  const userInitials = $derived(roleInitials(userName))

  let profileMenuOpen = $state(false)
  let profileDialogOpen = $state(false)
  let profileBtnEl: HTMLDivElement | undefined = $state()

  function logout(): void {
    authStore.clear()
    profileMenuOpen = false
    void goto('/login', { replaceState: true })
  }

  $effect(() => {
    if (!profileMenuOpen) return
    const onDown = (e: MouseEvent) => {
      if (profileBtnEl && !profileBtnEl.contains(e.target as Node)) {
        profileMenuOpen = false
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') profileMenuOpen = false
    }
    document.addEventListener('mousedown', onDown, true)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown, true)
      document.removeEventListener('keydown', onKey, true)
    }
  })
</script>

{#if isMap}
  <div class="fv-map-shell">
    <header class="fv-map-top" aria-label="Gyors navigáció">
      <a href="/" class="fv-map-back">← Kezdőlap</a>
      <a href="/notifications" class="fv-icon-btn fv-map-bell" aria-label="Értesítések">
        <span class="fv-bell">🔔</span>
        {#if unreadCount > 0}
          <span class="fv-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
        {/if}
      </a>
    </header>
    {@render children()}
  </div>
{:else}
  <div class="fv-app">
    <aside class="fv-side" aria-label="Főmenü">
      <a class="fv-logo" href="/">
        <span class="fv-logo-ico" aria-hidden="true">🌾</span>
        <span class="fv-logo-text">FieldVision</span>
      </a>
      <nav class="fv-nav">
        {#each nav as item (item.id)}
          <a
            href={item.href}
            class="fv-nav-item"
            class:fv-nav-item--active={activeNav === item.id}
            data-sveltekit-preload-data="hover"
          >
            <span class="fv-nav-ico" aria-hidden="true">{item.icon}</span>
            <span class="fv-nav-label">{item.label}</span>
          </a>
        {/each}
      </nav>
      <div class="fv-side-foot">
        <p class="fv-side-foot-label">Bejelentkezve</p>
        <div class="fv-user-mini">
          <span class="fv-av">{userInitials}</span>
          <span class="fv-user-mini-text">
            <span class="fv-user-name">{userName}</span>
            <span class="fv-user-role">{userRole}</span>
          </span>
        </div>
      </div>
    </aside>

    <div class="fv-main-col">
      <header class="fv-top">
        <div class="fv-search-wrap">
          <span class="fv-search-ico" aria-hidden="true">⌕</span>
          <input
            type="search"
            class="fv-search"
            placeholder="Keresés: terület, növény, gazdaság…"
            autocomplete="off"
          />
        </div>
        <div class="fv-top-actions">
          <a href="/notifications" class="fv-icon-btn" aria-label="Értesítések">
            <span class="fv-bell">🔔</span>
            {#if unreadCount > 0}
              <span class="fv-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
            {/if}
          </a>
          <div class="fv-profile-host" bind:this={profileBtnEl}>
            <button
              type="button"
              class="fv-profile-btn"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              onclick={() => (profileMenuOpen = !profileMenuOpen)}
            >
              <span class="fv-av-lg">{userInitials}</span>
              <span class="fv-profile-text">
                <span class="fv-profile-name">{userName}</span>
                <span class="fv-profile-role">{userRole}</span>
              </span>
              <span class="fv-chev" aria-hidden="true">▾</span>
            </button>
            {#if profileMenuOpen}
              <div class="fv-profile-menu" role="menu">
                <button
                  type="button"
                  class="fv-profile-menu-item"
                  role="menuitem"
                  onclick={() => {
                    profileDialogOpen = true
                    profileMenuOpen = false
                  }}
                >
                  <span aria-hidden="true">✎</span> Profil szerkesztése
                </button>
                <button
                  type="button"
                  class="fv-profile-menu-item fv-profile-menu-item--danger"
                  role="menuitem"
                  onclick={logout}
                >
                  <span aria-hidden="true">⎋</span> Kijelentkezés
                </button>
              </div>
            {/if}
          </div>
        </div>
      </header>
      <main class="fv-content">
        {@render children()}
      </main>
    </div>
  </div>
{/if}

<ProfileEditDialog
  open={profileDialogOpen}
  onClose={() => (profileDialogOpen = false)}
/>

<style>
  .fv-app {
    display: flex;
    min-height: 100svh;
    background: var(--fv-page-bg, #f7fafc);
  }

  .fv-side {
    width: 15.5rem;
    flex-shrink: 0;
    background: #1a202c;
    color: #e2e8f0;
    display: flex;
    flex-direction: column;
    padding: 1rem 0.75rem;
    gap: 1.25rem;
  }

  .fv-logo {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.35rem 0.6rem;
    border-radius: 10px;
    text-decoration: none;
    color: inherit;
  }

  .fv-logo:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .fv-logo-ico {
    font-size: 1.35rem;
    line-height: 1;
  }

  .fv-logo-text {
    font-weight: 700;
    font-size: 1.05rem;
    letter-spacing: -0.02em;
  }

  .fv-nav {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    flex: 1;
  }

  .fv-nav-item {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.55rem 0.75rem;
    border-radius: 10px;
    color: #a0aec0;
    text-decoration: none;
    font-size: 0.9rem;
    font-weight: 600;
    transition:
      background 0.15s ease,
      color 0.15s ease;
  }

  .fv-nav-item:hover {
    background: rgba(255, 255, 255, 0.06);
    color: #f7fafc;
  }

  .fv-nav-item--active {
    background: #48bb78;
    color: #fff;
  }

  .fv-nav-item--active:hover {
    background: #3da76a;
    color: #fff;
  }

  .fv-nav-ico {
    font-size: 0.95rem;
    opacity: 0.9;
    width: 1.25rem;
    text-align: center;
  }

  .fv-side-foot {
    padding-top: 0.5rem;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }

  .fv-side-foot-label {
    margin: 0 0 0.45rem 0.6rem;
    font-size: 0.65rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #718096;
  }

  .fv-user-mini {
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.4rem 0.6rem;
    border-radius: 10px;
  }

  .fv-av {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #48bb78, #2b6cb0);
    color: #fff;
    font-size: 0.72rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .fv-user-mini-text {
    display: flex;
    flex-direction: column;
    gap: 0.05rem;
    min-width: 0;
  }

  .fv-user-name {
    font-size: 0.82rem;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .fv-user-role {
    font-size: 0.72rem;
    color: #718096;
  }

  .fv-main-col {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    min-height: 100svh;
  }

  .fv-top {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.85rem 1.5rem;
    background: #fff;
    border-bottom: 1px solid #e2e8f0;
  }

  .fv-search-wrap {
    flex: 1;
    max-width: 28rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.45rem 0.85rem;
    background: #f7fafc;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
  }

  .fv-search-ico {
    opacity: 0.45;
    font-size: 1rem;
  }

  .fv-search {
    flex: 1;
    border: none;
    background: transparent;
    font: inherit;
    font-size: 0.9rem;
    color: #1a202c;
    min-width: 0;
  }

  .fv-search:focus {
    outline: none;
  }

  .fv-search::placeholder {
    color: #a0aec0;
  }

  .fv-top-actions {
    display: flex;
    align-items: center;
    gap: 0.65rem;
  }

  .fv-icon-btn {
    position: relative;
    width: 2.5rem;
    height: 2.5rem;
    border: none;
    border-radius: 10px;
    background: #f7fafc;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .fv-icon-btn:hover {
    background: #edf2f7;
  }

  .fv-bell {
    font-size: 1.05rem;
  }

  .fv-badge {
    position: absolute;
    top: 0.25rem;
    right: 0.3rem;
    min-width: 1rem;
    height: 1rem;
    padding: 0 0.25rem;
    border-radius: 999px;
    background: #e53e3e;
    color: #fff;
    font-size: 0.62rem;
    font-weight: 800;
    line-height: 1rem;
    text-align: center;
  }

  .fv-profile-btn {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.25rem 0.5rem 0.25rem 0.25rem;
    border: 1px solid #e2e8f0;
    border-radius: 999px;
    background: #fff;
    cursor: pointer;
    font: inherit;
  }

  .fv-profile-btn:hover {
    border-color: #cbd5e0;
  }

  .fv-av-lg {
    width: 2.15rem;
    height: 2.15rem;
    border-radius: 50%;
    background: linear-gradient(135deg, #ed64a6, #9f7aea);
    color: #fff;
    font-size: 0.75rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .fv-profile-text {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
  }

  .fv-profile-name {
    font-size: 0.82rem;
    font-weight: 700;
    color: #1a202c;
  }

  .fv-profile-role {
    font-size: 0.68rem;
    color: #718096;
  }

  .fv-chev {
    font-size: 0.65rem;
    color: #a0aec0;
    padding-right: 0.2rem;
  }

  .fv-content {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 1.25rem 1.5rem 2rem;
  }

  @media (max-width: 768px) {
    .fv-app {
      flex-direction: column;
    }

    .fv-side {
      width: 100%;
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      padding: 0.65rem;
    }

    .fv-nav {
      flex-direction: row;
      flex-wrap: wrap;
      width: 100%;
      order: 3;
    }

    .fv-side-foot {
      display: none;
    }

    .fv-search-wrap {
      max-width: none;
    }

    .fv-profile-text {
      display: none;
    }
  }

  .fv-profile-host {
    position: relative;
  }

  .fv-profile-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 0.45rem);
    min-width: 12rem;
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
    padding: 0.3rem;
    z-index: 100;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .fv-profile-menu-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.65rem;
    border: none;
    background: transparent;
    border-radius: 6px;
    font: inherit;
    font-size: 0.85rem;
    color: #1a202c;
    cursor: pointer;
    text-align: left;
  }

  .fv-profile-menu-item:hover {
    background: #edf2f7;
  }

  .fv-profile-menu-item--danger {
    color: #c53030;
  }

  .fv-profile-menu-item--danger:hover {
    background: #fff5f5;
  }

  .fv-map-shell {
    position: relative;
    min-height: 100vh;
  }

  .fv-map-top {
    position: fixed;
    top: 0.65rem;
    right: 0.65rem;
    left: 0.65rem;
    z-index: 1200;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
  }

  .fv-map-top > * {
    pointer-events: auto;
  }

  .fv-map-back {
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.4rem 0.7rem;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #e2e8f0;
    color: #2d3748;
    text-decoration: none;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }

  .fv-map-back:hover {
    background: #fff;
  }

  .fv-map-bell {
    margin-left: auto;
    background: rgba(255, 255, 255, 0.92);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }
</style>
