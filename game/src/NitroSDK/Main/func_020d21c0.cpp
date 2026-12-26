#include <globaldefs.h>
#include "host.h"

struct Struct_01ffd34c;
struct Mutex;
void ZeroInitializeMutex(Mutex*);
extern "C" void func_020d2930();

extern "C" void func_020d29b0(int alarm);

extern int gIsSoundSystemInitialized_02112750;
extern Struct_01ffd34c gSoundDataMutex_02112754;

// USA: func_020d21c0
extern "C" ARM void func_020d21c0(void) {
    if (gIsSoundSystemInitialized_02112750 != 0) {
        return;
    }
    gIsSoundSystemInitialized_02112750 = 1;
    ZeroInitializeMutex((Mutex*)&gSoundDataMutex_02112754);
    SetArm9IPCCommandHandler(SOUND, [](unsigned int, unsigned int alarm, unsigned int) { func_020d29b0(alarm); });
    func_020d2930();
}
