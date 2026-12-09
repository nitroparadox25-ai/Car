VERDANT ROADS — V19.1 SPORT + REAL-TIME MULTIPLAYER UPDATE CANDIDATE
=================================================================
This is a guarded source patch installer for the existing V19.0.0 game.
Do not extract into the game repository. Extract this archive into a separate folder.
Close the running game and local server. Double-click APPLY_V19_1.bat.
It recognizes X:\VERDANT_ROADS_RENDER_READY or asks for the full game folder path.
Node.js 20+ and npm are needed. The installer retrieves the pinned MIT-licensed
ws 8.23.1 dependency from npm (internet needed), and copies it into server-deps/ws.
It validates source anchors before writing; backup is a sibling of the game folder.
If source anchors differ or installation/tests fail, stop. On a test failure it
restores the original changed files. Do not commit any failed install.

Changes: persistent same-origin WebSocket transport for movement and snapshots;
existing HTTP room actions, existing SSE compatibility and server-side race rules;
20 Hz target, RTT clock correction, adaptive 150–350 ms interpolation buffer,
bounded 220 ms extrapolation, stale-pose hiding, reconnect and backlog protection;
remote wheel movement integrated from speed; network diagnostics in V report.
Sport-only input, steering envelope reduction, speed-sensitive steering clamp,
bounded lateral force and traction control, Space service brake, no drift mode.
The model named widebody-drift-coupe is preserved; only driving mode is removed.
Existing cars, map, liveries, cameras, reflection and lighting modules untouched.

VALIDATION:
In this build environment: all supplied .mjs files pass node --check; pure policy
and motion-buffer tests passed, including synthetic delay/drop samples.
Not run here: actual V19 source integration, dependency download, real server
WebSocket tests, Jolt runtime, Render internet multiplayer, browser FPS or visuals.
The installer runs real two-client local room/position/reconnect/complete race tests
and 48 Jolt flat-pad dry/wet tests on the user's original runtime. These are smoke
and stability gates, not proof of zero tyre slip or guaranteed internet performance.
The runtime tests have not been executed by the author in this environment.
An internet outage or extreme latency can still cause motion interruptions.

After the installer reports V19.1 LOCAL TESTS PASSED:
1. In the game folder, run PLAY_WITH_FRIENDS.bat (or node server.mjs).
2. Open two browser windows, create/join a room, drive and race. Verify no sustained
   teleporting, check Sport on pavement/grass/gravel/mud, and press V for diagnostics.
3. Only after testing, use git status and git diff --stat; confirm changes.
   git add .
   git commit -m "Verdant V19.1 Sport and WebSocket multiplayer"
   git push origin main
4. Render's existing node server.mjs start command and no-install build command can
   remain if server-deps/ws is committed. Auto-deploy must be enabled.
   Wait for the deploy to succeed, hard refresh both browsers, and repeat online test.
No Git push or deployment is performed by the installer.
