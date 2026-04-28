<script lang="ts">
  import { onMount } from 'svelte'
  import NavBar from './lib/NavBar.svelte'
  import Home from './lib/Home.svelte'
  import MapPage from './lib/MapPage.svelte'
  import SavedFields from './lib/SavedFields.svelte'

  type Page = 'home' | 'map' | 'saved'

  function parseHash(): { page: Page; loadFieldId?: string } {
    if (typeof window === 'undefined') return { page: 'home' }
    const full = window.location.hash.replace(/^#\/?/, '')
    const raw = (full.split('?')[0] ?? '').replace(/\/$/, '')
    if (raw === 'saved' || raw.startsWith('saved/')) return { page: 'saved' }
    if (raw.startsWith('map/load/')) {
      const id = raw.slice('map/load/'.length).split('/')[0]?.trim()
      if (id) return { page: 'map', loadFieldId: id }
    }
    if (raw === 'map' || (raw.startsWith('map/') && !raw.startsWith('map/load/'))) {
      return { page: 'map' }
    }
    return { page: 'home' }
  }

  let page = $state<Page>('home')
  let loadFieldId = $state<string | undefined>(undefined)

  function syncFromHash(): void {
    const p = parseHash()
    page = p.page
    loadFieldId = p.loadFieldId
  }

  onMount(() => {
    syncFromHash()
    const onHash = () => syncFromHash()
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })
</script>

<div class="app-shell">
  <NavBar {page} />
  <main class="main" class:main-home={page === 'home'}>
    {#if page === 'map'}
      <MapPage loadFieldId={loadFieldId} />
    {:else if page === 'saved'}
      <SavedFields />
    {:else}
      <Home />
    {/if}
  </main>
</div>
