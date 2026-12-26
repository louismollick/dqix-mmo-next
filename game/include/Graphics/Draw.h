#pragma once

// Submit complete operations. Matrix changes and visibility tests take
// effect immediately, while the browser draws the finished frame.
void SubmitModelCommand(unsigned command, const void* parameters);

namespace Draw
{
inline void mode(unsigned value) { SubmitModelCommand(0x10, &value); }
inline void push() { SubmitModelCommand(0x11, nullptr); }
inline void pop(unsigned value) { SubmitModelCommand(0x12, &value); }
inline void store(unsigned value) { SubmitModelCommand(0x13, &value); }
inline void identity() { SubmitModelCommand(0x15, nullptr); }
inline void scale(int x, int y, int z)
{
    const int args[] = { x, y, z };
    SubmitModelCommand(0x1b, args);
}
inline void translate(int x, int y, int z)
{
    const int args[] = { x, y, z };
    SubmitModelCommand(0x1c, args);
}
inline void colour(unsigned value) { SubmitModelCommand(0x20, &value); }
inline void uv(unsigned value) { SubmitModelCommand(0x22, &value); }
inline void vertex(unsigned xy, unsigned z)
{
    const unsigned args[] = { xy, z };
    SubmitModelCommand(0x23, args);
}
inline void vertexXY(unsigned value) { SubmitModelCommand(0x25, &value); }
inline void polygon(unsigned value) { SubmitModelCommand(0x29, &value); }
inline void texture(unsigned value) { SubmitModelCommand(0x2a, &value); }
inline void palette(unsigned value) { SubmitModelCommand(0x2b, &value); }
inline void diffuse(unsigned value) { SubmitModelCommand(0x30, &value); }
inline void specular(unsigned value) { SubmitModelCommand(0x31, &value); }
inline void begin(unsigned value) { SubmitModelCommand(0x40, &value); }
inline void end() { SubmitModelCommand(0x41, nullptr); }
inline void swap(unsigned value) { SubmitModelCommand(0x50, &value); }
inline void viewport(unsigned value) { SubmitModelCommand(0x60, &value); }
inline void testBox(unsigned x, unsigned y, unsigned z)
{
    const unsigned args[] = { x, y, z };
    SubmitModelCommand(0x70, args);
}
}
