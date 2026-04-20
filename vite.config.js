import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        crrzr: resolve(__dirname, 'projects/crrzr.html'),
        rover: resolve(__dirname, 'projects/rover.html'),
        ticketShop: resolve(__dirname, 'projects/ticket-shop.html'),
      },
    },
  },
});
