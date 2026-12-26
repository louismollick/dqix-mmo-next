# Run the game on the server in wasm32

The supplied C++ relies on 32-bit pointer layouts throughout its data tables and suspended calls. The server compiles it to wasm32 and supplies host functions for the platform interfaces. The server names what is on stage and the browser draws it from its own ROM, so players need neither a local game build nor a second simulation to verify their actions.
