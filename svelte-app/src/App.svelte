<script>
  import { onMount, onDestroy } from 'svelte';
  import Header from './Header.svelte';
  import Stats from './Stats.svelte';
  import ResumeSection from './ResumeSection.svelte';
  import ChristmasLights from './ChristmasLights.svelte';
  import MusicPlayer from './MusicPlayer.svelte';
  import Cited from './Cited.svelte';
  import Photo from './Photo.svelte';
  import data from './data.json';
  import { computeStreak } from './streak.js';
  import { photo } from './images.mjs';
  import { requested } from './nav.js';

  const linkedin = data.linkedin || '';
  const cvLink = data.cvLink || '';

  const emHighlights = data.emHighlights || [];
  const sarHighlights = data.sarHighlights || [];
  const educationHighlights = data.educationHighlights;
  const publicServiceHighlights = data.publicServiceHighlights;
  const coreSkillCategories = data.coreSkillCategories || [];
  const affiliations = data.affiliations;
  const strava = data.strava || '';
  const publications = data.publications || [];
  const awards = data.awards || [];
  const workExperience = data.workExperience || [];
  const educationDegreesList = data.educationDegreesList || [];
  const executiveEducation = data.executiveEducation || [];
  const teachingInstitutions = data.teachingInstitutions || [];
  const teachingPhotos = data.teachingPhotos || [];
  const runningStartPhotos = data.runningStartPhotos || [];
  const runningPhotos = data.runningPhotos || [];
  const cseppExplainer = data.cseppExplainer || null;
  const highSchool = data.highSchool || null;
  const additionalWorkHistory = data.additionalWorkHistory || [];

  // Counted in the viewer's local time zone, start date = day 1.
  // Re-checked every minute so an open tab rolls over at his midnight.
  let streak = computeStreak(data.streak.start);
  let streakTimer;
  onMount(() => {
    streakTimer = setInterval(() => {
      streak = computeStreak(data.streak.start);
    }, 60000);
  });
  onDestroy(() => clearInterval(streakTimer));

  const sec = (id) => data.sections[id];

  // Counts shown on the page come from the lists themselves, so they can't drift.
  const certCount = (data.certifications ? 2 : 0)
    + (data.certifications?.femaTraining?.length || 0)
    + (data.certifications?.sarCertifications?.length || 0);
  $: tokens = {
    streakYears: streak.years,
    streakDays: streak.days.toLocaleString('en-US'),
    teachingCount: teachingInstitutions.length,
    awardCount: awards.length,
    affiliationCount: (affiliations || []).length,
    certCount
  };
  $: fill = (text) => (text || '').replace(/\{(\w+)\}/g, (m, key) => (key in tokens ? tokens[key] : m));
  $: stats = data.stats.map((st) => ({ ...st, number: fill(st.number) }));

  // Lightbox items from a list of { file, alt }
  const gallery = (items) => items.map(({ file, alt }) => ({ src: photo(file), alt }));

  const emPhotos = [
    { file: '05-sar-portrait-orange-field.jpg', alt: 'Tommy Adams in orange SAR Arc\'teryx jacket' },
    { file: '13-sar-highline-valley.jpg', alt: 'Tommy Adams smiling in helmet at highline over valley' }
  ];
  const sarPhotos = [
    data.sarTeamPhoto && { file: data.sarTeamPhoto, alt: data.sarTeamPhotoAlt || 'WCSAR Water Rescue', position: 'center 30%' },
    { file: 'SAR-IMAGE-1B.jpg', alt: 'Wolfe County SAR' },
    data.wolfeCountySarPhoto && { file: data.wolfeCountySarPhoto, alt: data.wolfeCountySarPhotoAlt || 'Wolfe County SAR' },
    { file: '14-sar-team-rock-climb.jpg', alt: 'WCSAR team members on sandstone cliff during rescue training' },
    { file: 'SAR-IMAGE-1A.jpg', alt: 'Wolfe County SAR' },
    { file: '15-sar-cliff-rope-rescue.jpg', alt: 'Wolfe County SAR technical rope rescue on vertical sandstone cliff' },
    { file: '07-sar-cliff-edge-fog.jpg', alt: 'Tommy Adams at cliff edge overlooking fog-filled valley during SAR operation' }
  ].filter(Boolean);
  // The band under the introduction.
  const bandPhotos = [
    { file: 'tommy-portrait.jpg', alt: 'Tommy Adams in front of the U.S. and Kentucky flags', position: '50% 20%' },
    { file: '13-sar-highline-valley.jpg', alt: 'Tommy Adams smiling in helmet at highline over valley', position: 'center 30%' },
    { file: 'tommy-with-class.jpg', alt: 'Tommy Adams with students', position: '45% center' },
    { file: 'tommy-trail-running.jpg', alt: 'Tommy Adams trail running in New Zealand', position: 'center 40%' }
  ];

  // Nav order matches the page.
  const navItems = [
    ['emergency-management', 'Emergency Management'],
    ['training-exercise', 'Training & Exercise'],
    ['teaching-communication', 'Communication'],
    ['school-education', 'Education'],
    ['nonprofit-service', 'Public Service'],
    ['work-experience', 'Work Experience'],
    ['publications-awards', 'Publications & Awards'],
    ['personal-excellence', 'Personal Excellence'],
    ['community-service', 'Community Service'],
    ['competencies', 'Competencies'],
    ['certifications', 'Certifications'],
    ['affiliations', 'Affiliations']
  ];

  // Mark the section being read in the nav.
  let current = '';
  onMount(() => {
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) current = e.target.id; else if (current === e.target.id) current = ''; }),
      { rootMargin: '-20% 0px -75% 0px' }
    );
    navItems.forEach(([id]) => { const el = document.getElementById(id); if (el) seen.observe(el); });
    return () => seen.disconnect();
  });

  let lightboxSrc = '';
  let lightboxAlt = '';
  let lightboxItems = [];
  let lightboxIndex = -1;
  let lightboxImgEl = null;
  let sunHotspotBounds = null;

  function openLightbox(src, alt) {
    lightboxItems = [];
    lightboxIndex = -1;
    lightboxSrc = src;
    lightboxAlt = alt;
  }

  function openGallery(items, index) {
    if (!items?.length || index < 0 || index >= items.length) return;
    lightboxItems = items;
    lightboxIndex = index;
    lightboxSrc = items[index].src;
    lightboxAlt = items[index].alt;
  }

  function navigateLightbox(direction) {
    if (lightboxItems.length < 2 || lightboxIndex < 0) return;
    const nextIndex = (lightboxIndex + direction + lightboxItems.length) % lightboxItems.length;
    lightboxIndex = nextIndex;
    lightboxSrc = lightboxItems[nextIndex].src;
    lightboxAlt = lightboxItems[nextIndex].alt;
  }

  function closeLightbox() {
    lightboxSrc = '';
    lightboxAlt = '';
    lightboxItems = [];
    lightboxIndex = -1;
    sunHotspotBounds = null;
  }

  function handleLightboxKey(e) {
    if (!lightboxSrc) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') navigateLightbox(-1);
    if (e.key === 'ArrowRight') navigateLightbox(1);
  }

  let touchStartX = null;

  function handleTouchStart(e) {
    touchStartX = e.touches[0].clientX;
  }

  function handleTouchEnd(e) {
    if (touchStartX === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(delta) < 60) return;
    navigateLightbox(delta < 0 ? 1 : -1);
  }

  function paragraphs(text) {
    return text.split('\n\n');
  }

  // ── EASTER EGG ─────────────────────────────────────────
  let easterEggMode = false;
  let showActivationOverlay = false;
  let bgAudio = null;
  let fadeInInterval = null;
  let fadeOutInterval = null;

  // Toggle body class reactively
  $: if (typeof document !== 'undefined') {
    document.body.classList.toggle('upside-down', easterEggMode);
  }

  function activateEasterEgg() {
    if (easterEggMode) return;
    // Audio must be created & played synchronously inside the gesture handler for iOS Safari
    try {
      bgAudio = new Audio('./audio/stranger-things.mp3');
      bgAudio.loop = true;
      bgAudio.volume = 0;
      bgAudio.play().catch(() => {});
      // Fade in over 2s
      let vol = 0;
      if (fadeInInterval) clearInterval(fadeInInterval);
      fadeInInterval = setInterval(() => {
        vol = Math.min(vol + 0.04, 0.85);
        if (bgAudio) bgAudio.volume = vol;
        if (vol >= 0.85) { clearInterval(fadeInInterval); fadeInInterval = null; }
      }, 80);
    } catch (e) {}
    closeLightbox();
    showActivationOverlay = true;
    setTimeout(() => { easterEggMode = true; }, 600);
    setTimeout(() => { showActivationOverlay = false; }, 3200);
  }

  function stopAudioNow(audio) {
    if (fadeInInterval) { clearInterval(fadeInInterval); fadeInInterval = null; }
    if (fadeOutInterval) { clearInterval(fadeOutInterval); fadeOutInterval = null; }
    if (!audio) return;
    fadeOutInterval = setInterval(() => {
      audio.volume = Math.max(audio.volume - 0.06, 0);
      if (audio.volume <= 0) {
        clearInterval(fadeOutInterval); fadeOutInterval = null;
        audio.pause(); audio.currentTime = 0;
      }
    }, 50);
  }

  function deactivateEasterEgg() {
    easterEggMode = false;
    // Stop immediately — don't rely on a timer-based fade which iOS throttles,
    // leaving audio playing with no button to stop it.
    if (fadeInInterval) { clearInterval(fadeInInterval); fadeInInterval = null; }
    if (fadeOutInterval) { clearInterval(fadeOutInterval); fadeOutInterval = null; }
    if (bgAudio) { bgAudio.pause(); bgAudio.currentTime = 0; bgAudio = null; }
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      if (bgAudio && !bgAudio.paused) bgAudio.pause();
    } else {
      if (bgAudio && easterEggMode) bgAudio.play().catch(() => {});
    }
  }

  onMount(() => {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  });

  onDestroy(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    stopAudioNow(bgAudio);
    bgAudio = null;
  });

  // ── SUN HOTSPOT (lightbox) ──────────────────────────────
  const FOOTER_FILE = '08-ridge-run-sunset.jpg';
  const FOOTER_ALT = 'Tommy Adams looking off into the distance at sunset on a Kentucky ridge';
  const FOOTER_PHOTO = photo(FOOTER_FILE);

  // Fires when footer photo lightbox opens (covers both cached + fresh image cases)
  $: if (lightboxSrc === FOOTER_PHOTO && lightboxImgEl) {
    if (lightboxImgEl.complete && lightboxImgEl.naturalWidth > 0) _computeSunBounds();
    // on:load handles the uncached/first-load case
  }

  function _computeSunBounds() {
    // rAF ensures the browser has completed layout before we measure
    requestAnimationFrame(() => {
      if (!lightboxImgEl) return;
      const r = lightboxImgEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      // Doubled hitzone, shifted center up to cover sky above sun glow
      sunHotspotBounds = {
        left: r.left + r.width * 0.14,
        top:  r.top  + r.height * 0.44,
        size: Math.max(r.width * 0.36, 140)
      };
    });
  }
</script>

<svelte:window on:keydown={handleLightboxKey} />

{#if showActivationOverlay}
  <div class="ud-intro" aria-live="polite">
    <div class="ud-particles" aria-hidden="true">
      {#each Array(18) as _, i}
        <div class="ud-particle" style="left:{(i/18*100).toFixed(1)}%; animation-delay:{(i*0.17).toFixed(2)}s; animation-duration:{(3+i%4).toFixed(1)}s"></div>
      {/each}
    </div>
    <p class="ud-welcome">WELCOME TO THE</p>
    <p class="ud-title">UPSIDE DOWN</p>
    <p class="ud-sub">.... resume</p>
  </div>
{/if}

{#if easterEggMode}
  <div class="scanlines" aria-hidden="true"></div>
  <button class="return-btn" on:click={deactivateEasterEgg} aria-label="Return to normal view">
    ← Right-Side Up
  </button>
  <div class="lights-fixed" aria-hidden="true">
    <ChristmasLights />
  </div>
{/if}

<div class="container" class:ud-flipped={easterEggMode}>
  <Header
    name={data.name}
    roles={data.roles}
    {linkedin}
    {cvLink}
    photoFile="tommy-portrait.jpg"
    onPhotoClick={() => openLightbox(photo('tommy-portrait.jpg'), data.name)}
  />

  <main>
  <div class="intro wrap">
    <div class="statement">
      {#each paragraphs(data.statement) as para}
        <p>{para}</p>
      {/each}
    </div>
    <Stats {stats} />
  </div>

  <div class="band">
    {#each bandPhotos as p, i}
      <Photo file={p.file} alt={p.alt} position={p.position} large on:open={() => openGallery(gallery(bandPhotos), i)} />
    {/each}
  </div>

  {#if data.featured}
    <section class="featured wrap" aria-labelledby="featured-title">
      <div>
        <p class="featured-eyebrow">{data.featured.eyebrow}</p>
        <h2 id="featured-title">{data.featured.title}</h2>
      </div>
      <div>
        <p>{data.featured.body}</p>
        {#if data.featured.url}
          <a href={data.featured.url} target="_blank" rel="noopener noreferrer">About the CHDS program</a>
        {/if}
      </div>
    </section>
  {/if}

  {#if lightboxSrc}
    <div class="lightbox" on:click={closeLightbox} on:touchstart|passive={handleTouchStart} on:touchend={handleTouchEnd} role="dialog" aria-modal="true" tabindex="-1">
      {#if lightboxItems.length > 1}
        <button class="lightbox-nav lightbox-prev" on:click|stopPropagation={() => navigateLightbox(-1)} aria-label="Previous photo">‹</button>
        <button class="lightbox-nav lightbox-next" on:click|stopPropagation={() => navigateLightbox(1)} aria-label="Next photo">›</button>
      {/if}
      <button class="lightbox-close" on:click={closeLightbox} aria-label="Close">✕</button>
      <img src={lightboxSrc} alt={lightboxAlt} on:click|stopPropagation
        bind:this={lightboxImgEl} on:load={_computeSunBounds} />
      {#if lightboxSrc === FOOTER_PHOTO && !easterEggMode && sunHotspotBounds}
        <button class="lightbox-sun-hotspot"
          style="left:{sunHotspotBounds.left}px; top:{sunHotspotBounds.top}px; width:{sunHotspotBounds.size}px; height:{sunHotspotBounds.size}px;"
          on:click|stopPropagation={activateEasterEgg}
          on:touchend|preventDefault|stopPropagation={activateEasterEgg}
          aria-label="hidden" tabindex="-1"
        ></button>
      {/if}
      {#if lightboxItems.length > 1 && lightboxIndex >= 0}
        <div class="lightbox-counter">{lightboxIndex + 1} / {lightboxItems.length}</div>
      {/if}
    </div>
  {/if}

  <div class="body wrap">
  <nav class="rail" aria-label="Page sections">
    <ul>
      {#each navItems as [id, label]}
        <li><a href="#{id}" aria-current={current === id ? 'true' : undefined} on:click={() => requested.set({ id })}>{label}</a></li>
      {/each}
    </ul>
  </nav>
  <div class="content">

    <ResumeSection sectionId="emergency-management" preview="05-sar-portrait-orange-field.jpg" previewPosition="center 22%" title={sec('emergency-management').title} summary={fill(sec('emergency-management').summary)} tags={sec('emergency-management').tags.map(fill)}>
      <div class="photos photos-2">
        {#each emPhotos as p, i}
          <Photo file={p.file} alt={p.alt} position="center top" large on:open={() => openGallery(gallery(emPhotos), i)} />
        {/each}
      </div>

      <p>{paragraphs(data.emergencyContent)[0]}</p>

      <p>{paragraphs(data.emergencyContent)[1]}</p>

      {#if emHighlights.length > 0}
        <ul class="bullets">
          {#each emHighlights as item}
            <li><Cited text={item} /></li>
          {/each}
        </ul>
      {/if}

      {#if cseppExplainer}
        <details class="more">
          <summary>{cseppExplainer.title}<span class="toggle" aria-hidden="true"></span></summary>
            <div class="more-content">
              <p>{cseppExplainer.overview}</p>
              <h3>Program Overview</h3>
              <p>{cseppExplainer.programOverview}</p>
              <h3>Key Accomplishments</h3>
              <ul>
                {#each cseppExplainer.accomplishments as item}
                  <li>{item}</li>
                {/each}
              </ul>
              <p class="csepp-personal">{cseppExplainer.personalNote}</p>

              {#if cseppExplainer.kentuckyImpactIntro}
                <h3>What This Meant for Kentucky Communities</h3>
                <p>{cseppExplainer.kentuckyImpactIntro}</p>
                {#if cseppExplainer.kentuckyBenefits}
                  <ul>
                    {#each cseppExplainer.kentuckyBenefits as benefit}
                      <li>{benefit}</li>
                    {/each}
                  </ul>
                {/if}
              {/if}

              {#if cseppExplainer.affectedCountiesIntro}
                <h3>Affected Counties</h3>
                <p>{cseppExplainer.affectedCountiesIntro}</p>
                {#if cseppExplainer.affectedCounties}
                  <div class="csepp-county-table">
                    <div class="csepp-county-header">
                      <span>County</span><span>Zone</span>
                    </div>
                    {#each cseppExplainer.affectedCounties as row}
                      <div class="csepp-county-row">
                        <span>{row.county}</span><span>{row.zone}</span>
                      </div>
                    {/each}
                  </div>
                {/if}
              {/if}

              {#if cseppExplainer.transitionNote}
                <h3>Transition & Future</h3>
                <p>{cseppExplainer.transitionNote}</p>
              {/if}

              {#if cseppExplainer.partnershipNote}
                <p class="csepp-partnership">{cseppExplainer.partnershipNote}</p>
              {/if}

              {#if cseppExplainer.newsReference}
                <div class="csepp-news-ref">
                  <span>{cseppExplainer.newsReference.intro} </span>
                  <a href={cseppExplainer.newsReference.url} target="_blank" rel="noopener noreferrer">{cseppExplainer.newsReference.label}</a>
                </div>
              {/if}

              {#if cseppExplainer.pdfDocuments && cseppExplainer.pdfDocuments.length}
                <div class="csepp-pdf-docs">
                  <h3>Program Documents</h3>
                  {#each cseppExplainer.pdfDocuments as doc}
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" class="csepp-pdf-link">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                      {doc.label}
                    </a>
                  {/each}
                </div>
              {/if}
            </div>
        </details>
      {/if}

      <p>{paragraphs(data.emergencyContent)[2]}</p>

      {#if sarHighlights.length > 0}
        <ul class="bullets">
          {#each sarHighlights as item}
            <li>{item}</li>
          {/each}
        </ul>
      {/if}

      {#if data.wcsarExplainer}
        <details class="more">
          <summary>{data.wcsarExplainer.title}<span class="toggle" aria-hidden="true"></span></summary>
            <div class="more-content">
              <p class="csepp-personal">{data.wcsarExplainer.mission}</p>
              <p>{data.wcsarExplainer.overview}</p>
              <p>{data.wcsarExplainer.operations}</p>
              <h3>Notable Rescue</h3>
              <p>{data.wcsarExplainer.notableRescue}</p>
              <div class="csepp-news-ref">
                <a href={data.wcsarExplainer.websiteUrl} target="_blank" rel="noopener noreferrer">{data.wcsarExplainer.websiteLabel}</a>
              </div>
              <Photo file="SAR-IMAGE-1C.jpg" alt="Wolfe County SAR" large on:open={() => openLightbox(photo('SAR-IMAGE-1C.jpg'), 'Wolfe County SAR')} />
            </div>
        </details>
      {/if}

      <div class="photos photos-3 photos-end-wide">
        {#each sarPhotos as p, i}
          <Photo file={p.file} alt={p.alt} position={p.position} large={i === sarPhotos.length - 1} on:open={() => openGallery(gallery(sarPhotos), i)} />
        {/each}
      </div>
    </ResumeSection>

    {#if data.sections['training-exercise']}
    <ResumeSection sectionId="training-exercise" preview="SAR-IMAGE-1A.jpg" title={sec('training-exercise').title} summary={fill(sec('training-exercise').summary)} tags={sec('training-exercise').tags.map(fill)}>
      <p>{sec('training-exercise').intro}</p>
      {#each sec('training-exercise').groups as group}
        <h3>{group.heading}</h3>
        <ul class="bullets">
          {#each group.items as item}
            <li>{item}</li>
          {/each}
        </ul>
      {/each}
      <h3>{sec('training-exercise').keepTrainingHeading}</h3>
      {#each sec('training-exercise').keepTraining as para}
        <p>{para}</p>
      {/each}
    </ResumeSection>
    {/if}

    <ResumeSection sectionId="teaching-communication" preview="10-classroom-professor.png" previewPosition="left top" title={sec('teaching-communication').title} summary={fill(sec('teaching-communication').summary)} tags={sec('teaching-communication').tags.map(fill)}>
      <div class="photos">
        <Photo file="10-classroom-professor.png" alt="Tommy Adams in the classroom" position="center top" large on:open={() => openLightbox(photo('10-classroom-professor.png'), 'Tommy Adams in the classroom')} />
      </div>
      {#each paragraphs(data.educationContent) as para}
        <p>{@html para}</p>
      {/each}
      {#if teachingInstitutions.length > 0}
        <details class="more">
          <summary>Institutions Where I Taught<span class="toggle" aria-hidden="true"></span></summary>
            <div class="more-content">
              <div class="teaching-grid">
                {#each teachingInstitutions as inst}
                  <div class="teaching-card">{inst}</div>
                {/each}
              </div>
            </div>
        </details>
      {/if}
      {#if educationHighlights.length > 0}
        <ul class="bullets">
          {#each educationHighlights as item}
            <li>{item}</li>
          {/each}
        </ul>
      {/if}
      {#if teachingPhotos.length > 0}
        <div class="photos photos-3">
          {#each teachingPhotos as p, i}
            <Photo file={p.file} alt={p.alt || 'Teaching'} on:open={() => openGallery(gallery(teachingPhotos), i)} />
          {/each}
        </div>
      {/if}
      <div class="photos">
        <Photo file="tommy-with-class.jpg" alt="Tommy Adams with students" large on:open={() => openLightbox(photo('tommy-with-class.jpg'), 'Tommy Adams with students')} />
      </div>
    </ResumeSection>

    <ResumeSection sectionId="school-education" preview="teex-mgt314-cohort.jpg" title={sec('school-education').title} summary={fill(sec('school-education').summary)} tags={sec('school-education').tags.map(fill)}>
      <div class="school-ed-list">
        {#each executiveEducation as ed}
          <div class="exec-ed-card" class:upcoming={ed.status === 'upcoming'}>
            {#if ed.status === 'upcoming'}
              <span class="exec-ed-badge upcoming-badge">Upcoming</span>
            {/if}
            <div class="exec-ed-top">
              <span class="exec-ed-program">{ed.program}</span>
              {#if ed.status !== 'upcoming'}
                <span class="exec-ed-year">{ed.year}</span>
              {/if}
            </div>
            <div class="exec-ed-inst">{ed.institution}{ed.status === 'upcoming' ? ` — ${ed.year}` : ''}</div>
            {#if ed.location}
              <div class="exec-ed-location">{ed.location}</div>
            {/if}
            {#if ed.photo}
              <Photo file={ed.photo} alt={ed.photoAlt || ed.program} large on:open={() => openLightbox(photo(ed.photo), ed.photoAlt || ed.program)} />
            {/if}
          </div>
        {/each}

        {#if educationDegreesList.length > 0}
          <div class="ed-section-label">Academic Degrees</div>
          <div class="degrees-grid">
            {#each educationDegreesList as d}
              <div class="degree-card">
                <span class="degree-label">{d.degree}</span>
                <span class="degree-field">{d.field}</span>
                <span class="degree-inst">{d.institution}</span>
              </div>
            {/each}
          </div>
        {/if}

        {#if highSchool}
          <div class="degree-card-hs">
            <span class="degree-label">{highSchool.credential}</span>
            <span class="degree-field-hs">{highSchool.note}</span>
            <span class="degree-inst-hs">{highSchool.name}</span>
          </div>
        {/if}
      </div>
    </ResumeSection>

    <ResumeSection sectionId="nonprofit-service" title={sec('nonprofit-service').title} highlights={publicServiceHighlights} summary={fill(sec('nonprofit-service').summary)} tags={sec('nonprofit-service').tags.map(fill)}>
      {#each paragraphs(data.publicServiceContent) as para}
        <p>{para}</p>
      {/each}
    </ResumeSection>

    <ResumeSection sectionId="work-experience" title={sec('work-experience').title} summary={fill(sec('work-experience').summary)} tags={sec('work-experience').tags.map(fill)}>
      {#each workExperience as job}
        <div class="job">
          <div class="job-header">
            <div class="job-title-wrap">
              <span class="job-title">{job.title}</span>
              <span class="job-org">{job.org}</span>
            </div>
            <span class="job-dates">{job.dates}</span>
          </div>
          <ul class="job-bullets">
            {#each job.bullets as bullet}
              <li><Cited text={bullet} /></li>
            {/each}
          </ul>
        </div>
      {/each}

      <details class="more">
          <summary>Additional Work History<span class="toggle" aria-hidden="true"></span></summary>
            <div class="more-content">
            {#if additionalWorkHistory.length > 0}
              {#each additionalWorkHistory as job}
                <div class="job">
                  <div class="job-header">
                    <div class="job-title-wrap">
                      <span class="job-title">{job.title}</span>
                      <span class="job-org">{job.org}</span>
                    </div>
                    <span class="job-dates">{job.dates}</span>
                  </div>
                  {#if job.bullets}
                    <ul class="job-bullets">
                      {#each job.bullets as bullet}
                        <li>{bullet}</li>
                      {/each}
                    </ul>
                  {/if}
                </div>
              {/each}
            {:else}
              <p>Full work history available upon request.</p>
            {/if}
          </div>
      </details>
    </ResumeSection>

    {#if publications.length > 0 || awards.length > 0}
    <ResumeSection sectionId="publications-awards" title={sec('publications-awards').title} summary={fill(sec('publications-awards').summary)} tags={sec('publications-awards').tags.map(fill)}>
      <div class="pub-list">
        {#each publications as pub}
          <div class="pub-item">
            <div class="pub-title">
              {#if pub.book}
                {@html `"${pub.title}", a chapter in <em>${pub.book}</em>`}
              {:else if pub.italicTitle}
                <em>{pub.title}</em>
              {:else}
                "{pub.title}"
              {/if}
            </div>
            <div class="pub-meta">
              {#if pub.book}
                {pub.role} · {pub.year}
              {:else}
                {pub.role} · {pub.publisher} · {pub.year}
              {/if}
            </div>
            {#if pub.award}
              <div class="pub-award">{pub.award}</div>
            {/if}
          </div>
        {/each}
      </div>
      <ul class="awards-list">
        {#each awards as award}
          <li>{award}</li>
        {/each}
      </ul>
    </ResumeSection>
    {/if}

    <ResumeSection sectionId="personal-excellence" preview="08-ridge-run-sunset.jpg" previewPosition="center 45%" title={sec('personal-excellence').title} summary={fill(sec('personal-excellence').summary)} tags={sec('personal-excellence').tags.map(fill)}>
      <p><strong>{sec('personal-excellence').streakLead}</strong> <span class="streak-count">{tokens.streakDays}</span> {sec('personal-excellence').streakTail} {#if strava}<a class="strava-link" href={strava} target="_blank" rel="noopener noreferrer">Follow on Strava →</a>{/if}</p>
      <p>{@html sec('personal-excellence').travel}</p>
      {#if runningPhotos.length > 0}
        <div class="photos">
          {#each runningPhotos as p, i}
            <Photo file={p.file} alt={p.alt} large on:open={() => openGallery(gallery(runningPhotos), i)} />
          {/each}
        </div>
      {/if}
    </ResumeSection>

    <ResumeSection sectionId="community-service" preview="FB_IMG_1749325592465.jpg" title={sec('community-service').title} summary={fill(sec('community-service').summary)} tags={sec('community-service').tags.map(fill)}>
      {#each sec('community-service').paragraphs as para}
        <p>{@html para}</p>
      {/each}
      {#if runningStartPhotos.length > 0}
        <h3>{sec('community-service').photoLabel}</h3>
        <div class="photos photos-3">
          {#each runningStartPhotos as p, i}
            <Photo file={p.file} alt={p.alt || 'A Running Start'} on:open={() => openGallery(gallery(runningStartPhotos), i)} />
          {/each}
        </div>
      {/if}
    </ResumeSection>

    <ResumeSection sectionId="competencies" title={sec('competencies').title} skillCategories={coreSkillCategories} summary={fill(sec('competencies').summary)} tags={sec('competencies').tags.map(fill)}>
    </ResumeSection>

    <ResumeSection sectionId="certifications" title={sec('certifications').title} summary={fill(sec('certifications').summary)} tags={sec('certifications').tags.map(fill)}>
      {#if data.certifications}
        <div class="cert-section">
          <h3>Federal Grants Management Certificate</h3>
          <p>{data.certifications.grantsManagement}</p>
        </div>
        <div class="cert-section">
          <h3>FEMA / Emergency Management Training</h3>
          <ul class="course-list">
            {#each data.certifications.femaTraining as course}
              <li><strong>{course.code}</strong> — {course.name}</li>
            {/each}
          </ul>
        </div>
        <div class="cert-section">
          <h3>Search & Rescue Certifications</h3>
          <ul class="cert-list">
            {#each data.certifications.sarCertifications as cert}
              <li>{cert}</li>
            {/each}
          </ul>
        </div>
        <div class="cert-section">
          <h3>Executive Education</h3>
          <p>{data.certifications.executiveEducation}</p>
        </div>
      {/if}
    </ResumeSection>

    <ResumeSection sectionId="affiliations" title={sec('affiliations').title} orgs={affiliations} summary={fill(sec('affiliations').summary)} tags={sec('affiliations').tags.map(fill)}>
    </ResumeSection>

  </div>
  </div>
  </main>

  <section class="connect">
    <div class="wrap">
      <h2>{data.connect.heading}</h2>
      <div>
        <p>{data.connect.body}</p>
        <div class="actions">
          {#if linkedin}<a class="btn btn-accent" href={linkedin} target="_blank" rel="noopener noreferrer">Connect on LinkedIn</a>{/if}
          {#if cvLink}<a class="btn btn-outline" href={cvLink} target="_blank" rel="noopener noreferrer">Download CV</a>{/if}
        </div>
      </div>
    </div>
  </section>

  <footer class="closing">
    {#if data.closingQuote}
      <blockquote>
        <p>“{data.closingQuote.text}”</p>
        <cite>{data.closingQuote.attribution}</cite>
        {#if easterEggMode}<p class="footer-found-label">// you found it //</p>{/if}
      </blockquote>
    {/if}
    <Photo file={FOOTER_FILE} alt={FOOTER_ALT} large on:open={() => openLightbox(FOOTER_PHOTO, FOOTER_ALT)} />
  </footer>
</div>

<MusicPlayer artist="Tophouse" />
