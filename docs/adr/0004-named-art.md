# Send names for art and commands for the rest

The game's own drawing code runs on the server and the browser repeats its result. Each model, animation, texture, tile and letter travels as a place in the ROM. The browser poses and draws it on the GPU. Placement, matrices, lights and the few effect shapes built in code travel as compact drawing commands. We considered describing whole scenes instead. Every scene mixes models with those commands, so a second format would add code without removing the first.

The compiled game reports each write to video memory. Finding changes by comparing memory costs more CPU per tick.
