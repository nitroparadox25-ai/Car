VERDANT ROADS — GRAND TOUR
Complete standalone integration candidate, based on V18.6.

QUICK START
1. Extract the whole ZIP into a NEW folder. Keep your V18.6 backup.
2. Install Node.js 20+ if it is not already installed. No npm download is required; Jolt and Three are bundled.
3. Double-click PLAY_VERDANT.bat. The host opens http://127.0.0.1:8080.
4. Wait for the Ready to drive message, select Sport or Ultra Drift, choose Garage or Play.
5. V exports a performance report while driving.

DRIVING MODES
Sport: strong grounded lateral stability assist, traction control, ABS-style brake modulation, Space becomes normal braking. Natural tyre slip is still possible; this is not a literal zero-slip constraint.
Ultra Drift: looser rear lateral tyre curves, rear-biased AWD torque, expanded steering envelope, rear handbrake on Space, less restrictive traction assistance. Switching mode in menu resets to the starting position to safely rebuild the physics rig.
WASD or arrows, C changes cameras, R resets outside a race, Escape opens the menu (when not in free-look), V exports diagnostics. Mobile uses touch controls. No tyre smoke or dust effects; water spray in rain only.

GARAGE
Six original CC BY 4.0 vehicles with individual engine/mass/gearing and suspension profiles. Factory paint plus five original projected wrap designs per car. No copyrighted logos or exact franchise designs. Garage live 3D preview is rendered on demand. Visual alignment must be checked on a real browser/GPU.

LIGHTING & WEATHER
Six HDR presets: Afternoon, Golden hour, Midday, Overcast, Dusk and Night. Night enables low beams. Rain adds velocity-aligned streaks, wet materials, wet traction and water spray. No animated wipers or live mirror cameras. Existing V18.6 local reflections and pacing retained. Pacing defaults are selected from observed menu animation cadence (common 120/144/165 Hz); override in Settings. Menu does not render continuously.

PLAY WITH FRIENDS — SAME WI-FI
1. Host runs PLAY_WITH_FRIENDS.bat instead of PLAY_VERDANT.bat.
2. On host, choose Play with friends > Create room. Share room code and the host PC's LAN IPv4 URL (http://192.168.x.x:8080, using the actual ipconfig address).
3. Friend opens the same URL on a supported desktop or mobile browser, chooses a car and livery, then Play with friends > enter code > Join.
4. Drive together or host selects a race and Invite to race; other player opens Menu and Accept. Both cars move to starting grid and receive synchronized countdown.
5. Cross all ordered checkpoint gates, then the checkered finish line. Results are displayed when both finish. Menu > Leave room exits the session. The server lives in host's terminal; shutting it down ends the room.
LAN HTTP uses WebGL2 fallback where WebGPU requires HTTPS. For friends on separate networks, host the bundled Node server on a reachable HTTPS service with streaming SSE enabled and buffering disabled (set VERDANT_HOST=0.0.0.0 and VERDANT_PORT to platform port). This package does NOT deploy or include a public hosted server. No port forwarding needed for same Wi-Fi. Firewall/router client isolation may block LAN connections. Do not expose a development server directly to the public Internet without additional security controls.

NETWORK LIMITATIONS
Two-player private rooms, 20 Hz target updates via HTTP POST and Server-Sent Events, buffered interpolation. Remote cars are ghost vehicles, no remote physical collisions. Race gate order and basic movement plausibility are checked server-side; physical simulation remains client-side. This is not a fully server-authoritative anti-cheat implementation. EventSource reconnects for temporary loss within session; full refresh/rejoin recovery and persistent accounts are not implemented. Tested using two local simulated HTTP clients, not actual PC+phone over internet. Server room state is memory-only.

PERFORMANCE & VALIDATION
Preserved V18.6 collision staging, worker terrain preparation, vegetation culling, stable reflection capture and 120 Hz Jolt update/visual interpolation. No map or car geometry edits. 48 real WASM mode/surface tests, six original-geometry livery mapping checks, 30 texture checks, 12 HDR decoder checks, existing Jolt suspension/steering/wet-friction/pacing tests and actual two-client room/race integration passed. Actual GPU/visual/browser end-to-end test could not execute: Chromium local navigation returned ERR_BLOCKED_BY_ADMINISTRATOR. No guaranteed 60/120 FPS or GTA/Forza parity. The home cover is cropped from a previous user-supplied Verdant screenshot, not a current-build screenshot. Engine audio remains synthesized. Rain is an optimized particle/material approximation rather than volumetric water simulation. All graphics need actual device verification before production publishing.

Files: GRAND_TOUR_TEST_RESULTS.json, GRAND_TOUR_NETWORK_TEST.json, GRAND_TOUR_BROWSER_TEST.json, GRAND_TOUR_VALIDATION.json.
