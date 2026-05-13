<script lang="ts">
  import '../app.css'
  import { onMount } from 'svelte'
  import { goto } from '$app/navigation'
  import { page } from '$app/state'
  import AppShell from '$lib/AppShell.svelte'
  import { authStore } from '$lib/authStore.svelte'

  let { children } = $props()

  const PUBLIC_PATHS = new Set(['/login', '/register'])

  const path = $derived(page.url.pathname)
  const isPublic = $derived(PUBLIC_PATHS.has(path))

  onMount(() => {
    void authStore.init()
  })

  // Redirect logic: once auth has resolved, if we're not on a public route and
  // have no user, push the user to /login. Conversely, if a logged-in user
  // lands on /login or /register, send them to the dashboard.
  $effect(() => {
    if (!authStore.loaded) return
    if (!authStore.user && !isPublic) {
      void goto('/login', { replaceState: true })
      return
    }
    if (authStore.user && isPublic) {
      void goto('/', { replaceState: true })
    }
  })
</script>

<svelte:head>
  <title>FieldVision — Mezőgazdasági parcellák</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
  <link
    href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,400..700;1,14..32,400..700&display=swap"
    rel="stylesheet"
  />
</svelte:head>

<div class="app-root">
  {#if !authStore.loaded}
    <div class="auth-splash" role="status" aria-live="polite">Betöltés…</div>
  {:else if isPublic}
    {@render children()}
  {:else if authStore.user}
    <AppShell>{@render children()}</AppShell>
  {:else}
    <div class="auth-splash" role="status" aria-live="polite">Átirányítás a bejelentkezéshez…</div>
  {/if}
</div>

<style>
  .auth-splash {
    min-height: 100svh;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #4a5568;
    font-size: 0.95rem;
  }
</style>
