import { Application } from './core/Application.js';

const app = new Application(document.getElementById('app'));

if (import.meta.env.DEV) window.app = app;
