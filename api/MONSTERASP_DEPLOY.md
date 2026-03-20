MonsterASP Node API Deploy

1. Install API dependencies locally
- npm install

2. Upload these files/folders from api/
- public/
- server.js
- package.json
- package-lock.json
- web.config
- .env (or set env vars in panel)

3. Install production dependencies on server
- npm install --omit=dev

4. Set environment variables
- NODE_ENV=production
- ALLOWED_ORIGINS=https://ied26yhdev.runasp.net,http://ied26yhdev.runasp.net

5. Start app (if panel requires startup command)
- node server.js

Important
- Use ONE startup mode only:
	- Option A: iisnode via web.config (recommended on IIS)
	- Option B: panel startup command `node server.js`
- Do not enable both at the same time, or you can get `EADDRINUSE`.
- Port is handled automatically by hosting (PORT/HTTP_PLATFORM_PORT/IISNODE_PORT).

6. Verify endpoint
- https://your-api-domain/health
- https://your-api-domain/api/stats

Frontend note (app)
- Set VITE_API_BASE_URL to your API domain before building frontend.
