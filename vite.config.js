import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        nowtt: resolve(__dirname, 'projects/nowtt.html'),
        crrzr: resolve(__dirname, 'projects/crrzr.html'),
        rover: resolve(__dirname, 'projects/rover.html'),
        ticketShop: resolve(__dirname, 'projects/ticket-shop.html'),
        impressum: resolve(__dirname, 'legal/impressum.html'),
        datenschutz: resolve(__dirname, 'legal/datenschutz.html'),
        impressumDe: resolve(__dirname, 'legal/impressum-de.html'),
        datenschutzDe: resolve(__dirname, 'legal/datenschutz-de.html'),
      },
    },
  },
});
