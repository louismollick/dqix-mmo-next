# Send named art and one ordered list of 3D draws

The server chooses the models, animation times, letters, tiles and textures. It names their sources in the player's ROM. The browser evaluates model poses and materials and draws cached meshes on the GPU.

Matrix steps, views and draws share one list. A view sets the camera, lights and viewport. Each draw supplies its material through a model reference or a typed entry for a sprite, NPC piece, glyph, message, window, fade, sky or solid polygon. The browser builds polygons directly. Only the local ROM mesh reader needs to understand packed mesh instructions.

We previously kept drawing commands because adding scene entries alongside them would have required two renderers. Solid triangles and quads cover the remaining effects, so we could remove the command stream and its expander together. Hero ranges now refer to the same entries on both sides.

Placement still depends on order. Equipment can use a matrix slot left by another model. NPC pieces specify only X and Y and use the last vertex depth. The server keeps the matrix and visibility results used by the game and its random seed.

The compiled game reports each write to video memory. Finding changes by comparing memory costs more CPU per tick.
