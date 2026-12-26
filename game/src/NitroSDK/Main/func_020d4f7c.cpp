#include <globaldefs.h>
#include "NitroSDK/IPC.h"
#include "NitroSDK/Interrupts.h"

extern unsigned short gWirelessIPC_021142e0;

// USA: StartWirelessDriver_020d4f7c
extern "C" ARM int StartWirelessDriver_020d4f7c(int wirelessDriver, int, int dmaChannel) {
    unsigned int prior = DisableIRQInterrupts();
    int result;
    if (gWirelessIPC_021142e0) result = 3;
    else if (!wirelessDriver || (unsigned short)dmaChannel > 3 || (wirelessDriver & 31)) result = 6;
    else {
        InitializeInterProcessorCommunication();
        // The host never registers the local wireless channel.
        result = 4;
    }
    SetIRQInterruptState(prior);
    return result;
}
