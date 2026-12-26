#include <globaldefs.h>
#include "host.h"

extern "C" void func_020bc2f0(void);
extern "C" void func_020bed10(void);
extern "C" void func_020bceb4(void);

// USA: UpdateSound_020bbd9c
extern "C" ARM void UpdateSound_020bbd9c(void) {
    DeliverReplies();
    func_020bc2f0();
    func_020bceb4();
    func_020bed10();
    FlushSoundCommands();
}
