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
struct Point { int x, y, z; };
void solid(unsigned attributes, unsigned colour, Point a, Point b, Point c, Point d);
void triangle(unsigned attributes, unsigned colour, Point a, Point b, Point c);
inline void swap(unsigned value) { SubmitModelCommand(0x50, &value); }
inline void viewport(unsigned value) { SubmitModelCommand(0x60, &value); }
inline void testBox(unsigned x, unsigned y, unsigned z)
{
    const unsigned args[] = { x, y, z };
    SubmitModelCommand(0x70, args);
}
}
