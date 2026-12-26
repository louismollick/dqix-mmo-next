#include <globaldefs.h>
#include "NitroSDK/Wireless.h"

unsigned int DisableIRQInterrupts(void);
unsigned int SetIRQInterruptState(int mask);
extern "C" int CheckWirelessDriverStarted_020d41e8(void);
#include "NitroSDK/IPC.h"

extern "C" void func_020d468c(void);
void SetArm9IPCCommandHandler(int command, IPCCommandHandler handler);

struct Struct_021142e0_2 {
    unsigned short isDriverStarted_0_;
    unsigned char unknown_2_[2];
    unsigned int pDriver_4_;
};

extern struct Struct_021142e0_2 gWirelessIPC_021142e0;

// USA: ReleaseWirelessDriver_020d3fdc
extern "C" ARM int ReleaseWirelessDriver_020d3fdc(void) {
    unsigned int priorState = DisableIRQInterrupts();
    if (CheckWirelessDriverStarted_020d41e8() != 0) {
        SetIRQInterruptState(priorState);
        return 3;
    }
    int result = CheckWirelessState_020d424c(1, 0);
    if (result != 0) {
        return result;
    }
    func_020d468c();
    SetArm9IPCCommandHandler(0xa, 0);
    gWirelessIPC_021142e0.pDriver_4_ = 0;
    gWirelessIPC_021142e0.isDriverStarted_0_ = 0;
    SetIRQInterruptState(priorState);
    return 0;
}
