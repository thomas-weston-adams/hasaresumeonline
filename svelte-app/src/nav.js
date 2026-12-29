import { writable } from 'svelte/store';
// The section a visitor last asked for from the nav. That section opens itself.
export const requested = writable({ id: '' });
