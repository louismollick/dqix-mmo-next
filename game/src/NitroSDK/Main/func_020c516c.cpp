#include <globaldefs.h>
#include "Graphics/Draw.h"

// USA: LoadMatrix4x4_020c516c
extern "C" ARM void LoadMatrix4x4_020c516c(const void* matrix) {
    SubmitModelCommand(0x16, matrix);
}
