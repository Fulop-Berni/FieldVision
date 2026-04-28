<script lang="ts">
  let { page }: { page: 'home' | 'map' | 'saved' } = $props()
</script>

<header class="navbar">
  <a class="brand" href="#/">FieldVision</a>
  <nav class="nav-links" aria-label="Fő navigáció">
    <a href="#/" class="nav-tab" class:active={page === 'home'}>Home</a>
    <a href="#/map" class="nav-tab" class:active={page === 'map'}>Maps</a>
    <a href="#/saved" class="nav-tab" class:active={page === 'saved'}>Mentések</a>
  </nav>
</header>
