<script>
  import { photo } from './images.mjs';
  export let name;
  export let roles = [];
  export let photoFile;
  export let photoAlt = name;
  export let linkedin = '';
  export let cvLink = '';
  export let onPhotoClick;
</script>

<header class="hero">
  <div class="hero-text">
    <h1>{#each name.split(' ') as word}<span>{word}</span>{' '}{/each}</h1>
    <div class="hero-foot">
    <ul class="hero-roles">
      {#each roles as role}<li>{role}</li>{/each}
    </ul>
    <div class="actions">
      {#if linkedin}<a class="btn btn-accent" href={linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>{/if}
      {#if cvLink}<a class="btn btn-outline" href={cvLink} target="_blank" rel="noopener noreferrer">Traditional CV</a>{/if}
    </div>
    </div>
  </div>
  <button type="button" class="photo hero-photo" on:click={onPhotoClick} aria-label="View photo: {photoAlt}">
    <img src={photo(photoFile)} alt={photoAlt} fetchpriority="high" />
  </button>
</header>
