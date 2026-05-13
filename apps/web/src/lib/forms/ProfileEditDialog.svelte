<script lang="ts">
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import { updateMe, type UserRole } from '../authApi'
  import { authStore } from '../authStore.svelte'
  import PlacePicker from '../PlacePicker.svelte'

  type Place = { label: string; lat: number; lng: number } | null

  type Props = {
    open: boolean
    onClose: () => void
  }

  let { open, onClose }: Props = $props()

  const ROLES: { key: UserRole; label: string }[] = [
    { key: 'owner', label: 'Tulajdonos' },
    { key: 'maintainer', label: 'Fenntartó' },
    { key: 'worker', label: 'Dolgozó' },
  ]

  let name = $state('')
  let role = $state<UserRole>('owner')
  let place = $state<Place>(null)
  let password = $state('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  $effect(() => {
    if (!open) return
    const u = authStore.user
    if (!u) return
    name = u.name
    role = u.role
    place =
      u.placeLat !== null && u.placeLng !== null
        ? { label: u.placeLabel ?? '', lat: u.placeLat, lng: u.placeLng }
        : null
    password = ''
    err = null
    busy = false
  })

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (busy) return
    if (!name.trim()) {
      err = 'A név nem lehet üres.'
      return
    }
    err = null
    busy = true
    try {
      const updated = await updateMe({
        name: name.trim(),
        role,
        placeLabel: place?.label ?? null,
        placeLat: place?.lat ?? null,
        placeLng: place?.lng ?? null,
        password: password.length >= 8 ? password : undefined,
      })
      authStore.setUser(updated)
      onClose()
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<Modal {open} {onClose} title="Profil szerkesztése">
  <form class="fv-form" onsubmit={submit}>
    {#if err}
      <p class="fv-form-err" role="alert">{err}</p>
    {/if}

    <label class="fv-form-row">
      <span>Név</span>
      <input type="text" bind:value={name} required maxlength="80" />
    </label>

    <div class="fv-form-row">
      <span>Szerep</span>
      <div class="pe-role-row" role="radiogroup">
        {#each ROLES as r (r.key)}
          <button
            type="button"
            class="pe-role"
            class:pe-role--on={role === r.key}
            role="radio"
            aria-checked={role === r.key}
            onclick={() => (role = r.key)}
          >
            {r.label}
          </button>
        {/each}
      </div>
    </div>

    <div class="fv-form-row">
      <span>Helyszín</span>
      <PlacePicker value={place} onChange={(p) => (place = p)} />
    </div>

    <label class="fv-form-row">
      <span>Új jelszó (opcionális, min. 8 karakter)</span>
      <input
        type="password"
        bind:value={password}
        autocomplete="new-password"
        minlength="8"
        maxlength="120"
        placeholder="Hagyd üresen, ha nem változtatod"
      />
    </label>

    <div class="fv-form-actions">
      <button
        type="button"
        class="fv-form-btn fv-form-btn--ghost"
        onclick={onClose}
        disabled={busy}
      >
        Mégse
      </button>
      <button
        type="submit"
        class="fv-form-btn fv-form-btn--primary"
        disabled={busy || !name.trim()}
      >
        {busy ? 'Mentés…' : 'Mentés'}
      </button>
    </div>
  </form>
</Modal>

<style>
  .pe-role-row {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
  }

  .pe-role {
    font: inherit;
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.4rem 0.85rem;
    border: 1px solid #e2e8f0;
    background: #fff;
    color: #4a5568;
    border-radius: 999px;
    cursor: pointer;
  }

  .pe-role--on {
    background: #2d6a4f;
    color: #fff;
    border-color: #2d6a4f;
  }
</style>
