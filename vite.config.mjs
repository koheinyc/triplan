import { plannerMiddleware } from './planner-api.mjs';
export default {
  plugins: [{ name: 'tripflow-local-ai', configureServer(server) { server.middlewares.use(plannerMiddleware()); } }],
  server: { strictPort: true }
};
