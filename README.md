# Rinkframe 🏒

**Every goal, from any seat.**

Rinkframe is an interactive NHL hockey replay visualization project that reconstructs goal sequences using real player and puck tracking data from the NHL.

Instead of simply watching a traditional video replay, Rinkframe recreates the action inside a virtual hockey arena, allowing you to explore goals from different camera angles and follow the movement of players and the puck.

### Features

- **3D Hockey Replays:** Visualize reconstructed goal sequences inside a virtual hockey rink.
- **2D Tactical View:** Switch to a top-down view to observe player positioning and movement.
- **Interactive Cameras:** Explore the action using different camera angles, or follow individual players and the puck.
- **Replay Controls:** Pause, rewind, adjust playback speed, and watch sequences in slow motion.
- **Player Tracking:** View player positions, jersey numbers, team logos, and movement trails.
- **Goals & Saves:** Browse individual game events and switch between goals and saves.
- **Game Browser:** Explore available NHL games by date.
- **Interpolated Movement:** Smooth out the original tracking data to create more fluid animations.

### Data

Rinkframe uses real NHL game data and player tracking information, including recorded player and puck positions around scoring plays.

The tracking data is visualized in a reconstructed environment. Some visual elements, such as player models, sticks, and certain animations, are illustrative rather than directly recorded.

### Technology

- HTML, CSS and JavaScript
- Three.js for 3D rendering
- HTML Canvas for 2D visualizations
- Python for data fetching and local development
- GitHub Actions and GitHub Pages for automated deployment

### Disclaimer

Rinkframe is an unofficial, independent project and is not affiliated with, endorsed by, or associated with the National Hockey League (NHL) or its teams. NHL tracking data, team logos, and player imagery belong to their respective owners.
