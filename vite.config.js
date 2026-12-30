import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Helper para parsear query y body en el middleware de desarrollo Vite (emula req.query / req.body de Vercel)
async function hydrateVercelReq(req) {
  const urlObj = new URL(req.url || '/', 'http://localhost');
  req.query = Object.fromEntries(urlObj.searchParams.entries());
  if (req.method === 'POST' || req.method === 'PUT') {
    const raw = await new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
      });
      req.on('end', () => resolve(data));
    });
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (ct.includes('application/json') && raw) {
      try {
        req.body = JSON.parse(raw);
      } catch {
        req.body = {};
      }
    } else if (ct.includes('application/x-www-form-urlencoded') && raw) {
      req.body = Object.fromEntries(new URLSearchParams(raw).entries());
    } else {
      req.body = {};
    }
  } else {
    req.body = {};
  }
}

// Plugin de desarrollo: ejecuta las funciones serverless de /api (Vercel) dentro de `npm run dev`
const localApiPlugin = (env) => ({
  name: 'local-vercel-api',
  apply: 'serve',
  configureServer(server) {
    // Exponer variables de servidor (sin prefijo VITE_) a las funciones /api
    Object.assign(process.env, env);
    const mountRoute = (routePath, modulePath) => {
      server.middlewares.use(routePath, async (req, res) => {
        try {
          await hydrateVercelReq(req);
          const mod = await server.ssrLoadModule(modulePath);
          await mod.default(req, res);
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: e.message }));
        }
      });
    };
    mountRoute('/api/google-reviews', '/api/google-reviews.js');
    mountRoute('/api/payments/webpay-create', '/api/payments/webpay-create.js');
    mountRoute('/api/payments/webpay-return', '/api/payments/webpay-return.js');
    mountRoute('/api/send-email', '/api/send-email.js');
  },
});

// Plugin personalizado para inyectar carga asíncrona en las hojas de estilo compiladas
const asyncCssPlugin = () => {
  return {
    name: 'async-css-plugin',
    transformIndexHtml(html) {
      // 1. Eliminar por completo el link estático del CSS de Leaflet/Mapas del HTML inicial
      let cleanHtml = html.replace(/<link\s+rel="stylesheet"\s+crossorigin\s+href="[^"]*vendor-maps[^"]*"\s*\/?>/g, '');
      
      // 2. Hacer asíncronos el resto de estilos no críticos
      return cleanHtml.replace(
        /<link\s+rel="stylesheet"\s+crossorigin\s+href="([^"]+)"\s*\/?>/g,
        '<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media=\'all\'">'
      );
    }
  };
};

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), asyncCssPlugin(), localApiPlugin(loadEnv(mode, process.cwd(), ''))],
  build: {
    modulePreload: {
      // Filtra de manera selectiva para que el navegador pre-cargue dependencias críticas en paralelo,
      // pero bloquee por completo la pre-carga del chunk pesado del mapa (vendor-maps).
      resolveDependencies(filename, deps) {
        return deps.filter(dep => !dep.includes('vendor-maps'));
      }
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Agrupamos únicamente el mapa (Leaflet) por separado para cargarlo de manera diferida/lazy.
          // React, React-DOM, Router e Iconos vuelven al index principal para evitar waterfalls de red.
          if (id.includes('node_modules/leaflet') || id.includes('components/ChileMap')) {
            return 'vendor-maps';
          }
        }
      }
    },
    sourcemap: false,
    cssCodeSplit: false,
  }
}))

// Forzando el reinicio del servidor de Vite para que reconozca los nuevos assets
