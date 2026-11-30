<script lang="ts">
  import './formStyles.css'
  import Modal from './Modal.svelte'
  import { roleLabel, updateMe } from '../authApi'
  import { authStore } from '../authStore.svelte'
  import PlacePicker from '../PlacePicker.svelte'

  type Place = { label: string; lat: number; lng: number } | null

  type Props = {
    open: boolean
    onClose: () => void
  }

  let { open, onClose }: Props = $props()

  let name = $state('')
  let roleLabelText = $state('')
  let place = $state<Place>(null)
  let password = $state('')
  let busy = $state(false)
  let err = $state<string | null>(null)

  $effect(() => {
    if (!open) return
    const u = authStore.user
    if (!u) return
    name = u.name
    roleLabelText = roleLabel(u.role)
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
      <p class="pe-role-readonly">{roleLabelText}</p>
      <p class="pe-role-hint">A szerep csak meghívással vagy adminisztrátori úton változtatható.</p>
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

  .pe-role-readonly {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 600;
    color: #2d3748;
  }

  .pe-role-hint {
    margin: 0.25rem 0 0;
    font-size: 0.75rem;
    color: #718096;
  }
</style>
