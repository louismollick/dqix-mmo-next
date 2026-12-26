#include <globaldefs.h>
#include "NitroSDK/Wireless.h"

extern "C" void* GetWirelessDriver_020d41d8(void);
extern "C" void InvalidateDataCacheRange(const void* addr, unsigned int size);
extern "C" void SetWirelessCommandCallback_020d404c(int command, int callback);

struct WirelessDriver_020d5aec {
    unsigned char unknown_0_[4];
    char* pStatus_4_;
};

// USA: StopWirelessExchange_020d5aec
extern "C" ARM int StopWirelessExchange_020d5aec(int callback) {
    struct WirelessDriver_020d5aec* wirelessDriver = (struct WirelessDriver_020d5aec*)GetWirelessDriver_020d41d8();
    int result = CheckWirelessState_020d424c(2, 9, 0xa);
    if (result != 0) {
        return result;
    }
    InvalidateDataCacheRange((const void*)((int)(wirelessDriver->pStatus_4_ + 0xc)), 4);
    if (*(int*)(wirelessDriver->pStatus_4_ + 0xc) == 0) {
        return 3;
    }
    SetWirelessCommandCallback_020d404c(0x10, callback);
    result = SendWirelessCommand_020d40bc(0x10, 0);
    return (result == 0) ? 2 : result;
}
