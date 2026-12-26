#include "Graphics/Draw.h"
#include <globaldefs.h>

// USA: func_020292ec
extern "C" ARM void func_020292ec(int arg0, int arg1, int arg2, int arg3, int arg4, unsigned attributes) {
    Draw::push();
    Draw::identity();
    Draw::translate(arg0 << 12, arg1 << 12, 0x3ff000);
    Draw::scale(arg2 << 12, arg3 << 12, 0x1000);
    Draw::solid(attributes, arg4, {0,0,4096}, {4096,0,4096}, {4096,4096,4096}, {0,4096,4096});
    Draw::pop(1);
}
