import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Todo queda en un solo HTML para poder abrirlo con doble clic, sin internet.
export default defineConfig({
  plugins: [viteSingleFile()],
  server: { port: 5173, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
});
