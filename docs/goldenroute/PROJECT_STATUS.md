# GoldenRoute AI handoff

Objective is to help Mumbai ambulance crews compare fictional hospital resource readiness and send simulated pre-alerts. This academic prototype must never be used for real dispatch.

Phase 0 setup and Phase 1 dashboard shell exist. The overview still includes the original customer table and inert Export control. Phase 2 adds the standalone engine, fixtures, tests, API handlers and vanilla Zustand store. No UI is wired to the engine yet. See PHASE_2.md for imports, state actions and API examples, ALGORITHM.md for policy and DEMO_SCENARIOS.md for replay.

The root redirects to /dashboard/default. Other dashboard routes are /dashboard/ambulance, /dashboard/hospital, /dashboard/control-room, /dashboard/simulation and /dashboard/performance. Keep Next.js 16 App Router server pages small, put interactivity in route-local client components and preserve Studio Admin themes. Read AGENTS.md, the installed Next guides and local wrappers before work. Leave UI and calendar primitives intact.

Next implement Phase 3 crew-confirmed input, shared store provider, explanations, manual selection, backup list and Mumbai map. Adapt prefetched OSRM routes through RoutingProvider. Phase 4 adds hospital intake and resource editing. Phase 5 connects control room and requires atomic backend allocation for multiple devices. Phase 6 adds scenario and performance views using calculated baselines. Phase 7 covers end-to-end testing and deployment.

All data and routing are simulated, time advances explicitly and state resets on reload. No live or shared backend exists. Review the inherited vercel.json skip-build and external redirect configuration before any deployment. The existing deploy script targets Cloudflare. No deployment or commit is part of Phase 2.
