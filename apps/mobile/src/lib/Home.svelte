<section class="home" aria-label="Kezdőképernyő">
  <div class="hero">
    <div class="hero-bg" aria-hidden="true"></div>
    <div class="hero-scrim" aria-hidden="true"></div>

    <div class="hero-content">
      <p class="eyebrow">FieldVision</p>
      <h1>Mezőgazdasági földek áttekintése</h1>
      <p class="lead">
        Parcella hozzáadása: beírva, fájlból / képről (OCR), vagy térképen berajzolva — utána
        a határ a térképen (Stereo 70, Carte Funciară).
      </p>
      <p class="cta-line">
        <a class="cta" href="#/map">Parcella hozzáadása</a>
      </p>
    </div>
  </div>
</section>

<style>
  .hero {
    position: relative;
    flex: 1;
    min-height: calc(100svh - 3.5rem);
    overflow: hidden;
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }

  .hero-bg {
    position: absolute;
    inset: 0;
    background-image: url('/hero-field.png');
    background-size: cover;
    background-position: center;
  }

  .hero-scrim {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.2) 0%,
      rgba(0, 0, 0, 0.12) 45%,
      rgba(0, 0, 0, 0.42) 100%
    );
  }
</style>
