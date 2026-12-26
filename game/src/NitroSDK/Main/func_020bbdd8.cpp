#include <globaldefs.h>
#include "host.h"

extern "C" void func_020bd02c(void);
extern "C" void func_020d1f0c(int arg0, int arg1, int arg2, int arg3);

// USA: func_020bbdd8
extern "C" ARM void func_020bbdd8(void) {
    func_020bd02c();
    func_020d1f0c(0, 0, 0, 0);
    FlushSoundCommands();
}
