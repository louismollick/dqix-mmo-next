#include "Graphics/Draw.h"
#include <globaldefs.h>

// USA: WriteTexCoords_0203fc28
extern "C" ARM void WriteTexCoords_0203fc28(int x, int y) {
    Draw::uv((unsigned short)(short)(x >> 8) | ((unsigned short)(short)(y >> 8) << 16));
}
