<script lang="ts">
  import { page } from '$app/state'

  const navPage = $derived.by(() => {
    const path = page.url.pathname
    if (path === '/saved' || path.startsWith('/saved/')) return 'saved' as const
    if (path === '/map' || path.startsWith('/map/')) return 'map' as const
    return 'home' as const
  })
</script>

<header class="navbar">
  <a class="brand" href="/">FieldVision</a>
  <nav class="nav-links" aria-label="Fő navigáció">
    <a href="/" class="nav-tab" class:active={navPage === 'home'}>Home</a>
    <a href="/map" class="nav-tab" class:active={navPage === 'map'}>Maps</a>
    <a href="/saved" class="nav-tab" class:active={navPage === 'saved'}>Mentések</a>
  </nav>
</header>
