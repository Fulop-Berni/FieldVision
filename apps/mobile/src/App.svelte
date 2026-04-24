<script lang="ts">
  import { onMount } from 'svelte'
  import NavBar from './lib/NavBar.svelte'
  import Home from './lib/Home.svelte'
  import MapPage from './lib/MapPage.svelte'

  type Page = 'home' | 'map'

  function parseHash(): Page {
    if (typeof window === 'undefined') return 'home'
    const raw = window.location.hash.replace(/^#\/?/, '')
    return raw === 'map' ? 'map' : 'home'
  }

  let page = $state<Page>(parseHash())

  onMount(() => {
    page = parseHash()
    const onHash = () => {
      page = parseHash()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })
</script>

<div class="app-shell">
  <NavBar {page} />
  <main class="main" class:main-home={page === 'home'}>
    {#if page === 'map'}
      <MapPage />
    {:else}
      <Home />
    {/if}
  </main>
</div>
