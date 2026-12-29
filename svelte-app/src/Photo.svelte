<script>
  // A clickable photo. Parents listen for on:open to show it in the lightbox.
  import { createEventDispatcher } from 'svelte';
  import { photo, thumb } from './images.mjs';
  export let file;
  export let alt = '';
  export let large = false;
  export let position = '';
  const dispatch = createEventDispatcher();
</script>

<button type="button" class="photo" class:photo-large={large} on:click={() => dispatch('open')} aria-label="View photo: {alt}">
  <img src={large ? photo(file) : thumb(file)} {alt} loading="lazy" style={position ? `object-position: ${position}` : ''} />
</button>
