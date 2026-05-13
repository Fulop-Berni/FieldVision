<script lang="ts">
  import { goto } from '$app/navigation'
  import '$lib/forms/formStyles.css'
  import { register, type UserRole } from '$lib/authApi'
  import { authStore } from '$lib/authStore.svelte'
  import PlacePicker from '$lib/PlacePicker.svelte'

  type Place = { label: string; lat: number; lng: number }

  let name = $state('')
  let email = $state('')
  let password = $state('')
  let passwordConfirm = $state('')
  let role = $state<UserRole>('owner')
  let place = $state<Place | null>(null)
  let busy = $state(false)
  let err = $state<string | null>(null)

  const ROLES: { key: UserRole; label: string; desc: string }[] = [
    { key: 'owner', label: 'Tulajdonos', desc: 'Te birtokolod a területeket' },
    { key: 'maintainer', label: 'Fenntartó', desc: 'Te kezeled a gazdaságot' },
    { key: 'worker', label: 'Dolgozó', desc: 'A területeken dolgozol' },
  ]

  const canSubmit = $derived(
    !busy &&
      name.trim().length > 0 &&
      email.trim().length > 0 &&
      password.length >= 8 &&
      password === passwordConfirm &&
      place !== null,
  )

  async function submit(e: SubmitEvent): Promise<void> {
    e.preventDefault()
    if (!canSubmit || !place) return
    err = null
    busy = true
    try {
      const result = await register({
        email: email.trim(),
        password,
        name: name.trim(),
        role,
        placeLabel: place.label,
        placeLat: place.lat,
        placeLng: place.lng,
      })
      authStore.setSession(result)
      void goto('/', { replaceState: true })
    } catch (e) {
      err = (e as Error).message
    } finally {
      busy = false
    }
  }
</script>

<svelte:head>
  <title>Regisztráció — FieldVision</title>
</svelte:head>

<div class="reg-shell">
  <main class="reg-card">
    <header class="reg-head">
      <span class="reg-logo" aria-hidden="true">🌾</span>
      <h1 class="reg-title">Regisztráció</h1>
      <p class="reg-sub">
        Hozz létre fiókot, és mondd el, hol vannak a területeid — a térkép erre a helyre fog kinyílni.
      </p>
    </header>

    <form class="fv-form reg-form" onsubmit={submit}>
      {#if err}
        <p class="fv-form-err" role="alert">{err}</p>
      {/if}

      <section class="reg-section">
        <h2 class="reg-section-h">Fiók adatai</h2>
        <label class="fv-form-row">
          <span>Név</span>
          <input
            type="text"
            autocomplete="name"
            bind:value={name}
            placeholder="pl. Kovács Anna"
            required
            maxlength="80"
          />
        </label>
        <label class="fv-form-row">
          <span>E-mail</span>
          <input
            type="email"
            autocomplete="email"
            bind:value={email}
            placeholder="pl. anna@gazdasag.hu"
            required
            maxlength="160"
          />
        </label>
        <div class="fv-form-row-grid">
          <label class="fv-form-row">
            <span>Jelszó (min. 8 karakter)</span>
            <input
              type="password"
              autocomplete="new-password"
              bind:value={password}
              required
              minlength="8"
              maxlength="120"
            />
          </label>
          <label class="fv-form-row">
            <span>Jelszó megerősítése</span>
            <input
              type="password"
              autocomplete="new-password"
              bind:value={passwordConfirm}
              required
              minlength="8"
              maxlength="120"
            />
          </label>
        </div>
        {#if password && passwordConfirm && password !== passwordConfirm}
          <p class="reg-warning" role="alert">A két jelszó nem egyezik.</p>
        {/if}
      </section>

      <section class="reg-section">
        <h2 class="reg-section-h">Szerep</h2>
        <div class="reg-role-row" role="radiogroup" aria-label="Szerep">
          {#each ROLES as r (r.key)}
            <button
              type="button"
              class="reg-role"
              class:reg-role--on={role === r.key}
              role="radio"
              aria-checked={role === r.key}
              onclick={() => (role = r.key)}
            >
              <span class="reg-role-label">{r.label}</span>
              <span class="reg-role-desc">{r.desc}</span>
            </button>
          {/each}
        </div>
      </section>

      <section class="reg-section">
        <h2 class="reg-section-h">Helyszín, ahol a területek vannak</h2>
        <PlacePicker value={place} onChange={(p) => (place = p)} />
      </section>

      <div class="fv-form-actions reg-actions">
        <a href="/login" class="fv-form-btn fv-form-btn--ghost">Van már fiókom</a>
        <button
          type="submit"
          class="fv-form-btn fv-form-btn--primary"
          disabled={!canSubmit}
        >
          {busy ? 'Regisztráció…' : 'Regisztráció & belépés'}
        </button>
      </div>
    </form>
  </main>
</div>

<style>
  .reg-shell {
    min-height: 100svh;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 2rem 1.25rem;
    background: linear-gradient(135deg, #2d6a4f 0%, #40916c 100%);
  }

  .reg-card {
    width: 100%;
    max-width: 38rem;
    background: #fff;
    border-radius: 16px;
    padding: 1.75rem 1.85rem 1.65rem;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
  }

  .reg-head {
    text-align: center;
    margin-bottom: 1.25rem;
  }

  .reg-logo {
    display: inline-block;
    font-size: 2rem;
    line-height: 1;
    margin-bottom: 0.45rem;
  }

  .reg-title {
    margin: 0 0 0.35rem;
    font-size: 1.5rem;
    font-weight: 800;
    color: #1a202c;
  }

  .reg-sub {
    margin: 0;
    color: #4a5568;
    font-size: 0.92rem;
    line-height: 1.5;
  }

  .reg-form {
    gap: 1.2rem;
  }

  .reg-section {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }

  .reg-section-h {
    margin: 0 0 0.15rem;
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: #4a5568;
  }

  .reg-warning {
    margin: 0;
    padding: 0.5rem 0.7rem;
    border-radius: 8px;
    background: #fff5f5;
    border: 1px solid #feb2b2;
    color: #c53030;
    font-size: 0.85rem;
  }

  .reg-role-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.5rem;
  }

  @media (max-width: 540px) {
    .reg-role-row {
      grid-template-columns: 1fr;
    }
  }

  .reg-role {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    align-items: flex-start;
    padding: 0.7rem 0.85rem;
    border: 1px solid #dcd4c8;
    border-radius: 10px;
    background: #fff;
    text-align: left;
    cursor: pointer;
    font: inherit;
    color: #1a202c;
    transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
  }

  .reg-role:hover {
    border-color: #40916c;
  }

  .reg-role--on {
    border-color: #2d6a4f;
    background: #e8f0e4;
    box-shadow: 0 0 0 1px #2d6a4f;
  }

  .reg-role-label {
    font-size: 0.92rem;
    font-weight: 700;
  }

  .reg-role-desc {
    font-size: 0.75rem;
    color: #4a5568;
  }

  .reg-actions {
    margin-top: 0.5rem;
    justify-content: flex-end;
    flex-wrap: wrap;
  }

  .reg-actions :global(.fv-form-btn) {
    min-width: 9rem;
  }
</style>
