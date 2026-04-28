<script lang="ts">
  import '../app.css'
  import NavBar from '$lib/NavBar.svelte'
  import { page } from '$app/state'

  let { children } = $props()

  const isHome = $derived(page.url.pathname === '/')
</script>

<svelte:head>
  <title>FieldVision</title>
</svelte:head>

<div class="app-shell app-root">
  <NavBar />
  <main class="main" class:main-home={isHome}>
    {@render children()}
  </main>
</div>
