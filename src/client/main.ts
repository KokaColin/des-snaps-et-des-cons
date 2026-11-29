import { mount } from 'svelte';
import App from './App.svelte';
import { registerServiceWorker } from './lib/install.svelte';
import './styles.css';

const target = document.getElementById('app');
if (!target) throw new Error('Élément #app introuvable');

registerServiceWorker();

export default mount(App, { target });
