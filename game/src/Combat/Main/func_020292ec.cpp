#include "Graphics/Draw.h"
#include <globaldefs.h>

// USA: func_020292ec
extern "C" ARM void func_020292ec(int arg0, int arg1, int arg2, int arg3, int arg4) {
    Draw::push();
    Draw::identity();
    Draw::translate(arg0 << 12, arg1 << 12, 0x3ff000);
    Draw::scale(arg2 << 12, arg3 << 12, 0x1000);
    Draw::begin(1);
    Draw::colour(arg4 & 0xffff);
    Draw::vertex(0, 0x1000);
    Draw::vertex(0x1000, 0x1000);
    Draw::vertex(0x10001000, 0x1000);
    Draw::vertex(0x10000000, 0x1000);
    Draw::end();
    Draw::pop(1);
}
