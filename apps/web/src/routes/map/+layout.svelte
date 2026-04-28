<script lang="ts">
  import { page } from '$app/state'
  import MapPage from '$lib/MapPage.svelte'

  let { children } = $props()

  const loadFieldId = $derived.by(() => {
    const m = /^\/map\/load\/([^/]+)/.exec(page.url.pathname)
    return m?.[1]
  })
</script>

<MapPage loadFieldId={loadFieldId} />
<div class="map-layout-outlet" aria-hidden="true">
  {@render children()}
</div>

<style>
  .map-layout-outlet {
    display: none;
  }
</style>
