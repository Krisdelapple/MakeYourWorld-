# Project guidance

- Preserve existing Make Your World features and visual behavior unless the task explicitly requests a change.
- Avoid broad refactors when a focused change is sufficient.
- Keep translations consistent across the languages already supported by the app.
- The project uses React, TanStack Start, Vite, Tailwind CSS, and Nitro.
- The Vite configuration is provider-neutral and the deployment target is selected by the hosting platform; the repository currently includes Vercel framework detection.
- Do not add hosting-provider branding, badges, telemetry, or provider-specific SDKs to the application UI without an explicit request.
- Test the production build after changing routing, server entry, Vite plugins, or deployment configuration.
