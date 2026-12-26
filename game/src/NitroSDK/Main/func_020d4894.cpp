#include <globaldefs.h>
#include "NitroSDK/Wireless.h"

extern "C" void* GetWirelessDriver_020d41d8(void);
extern "C" void InvalidateDataCacheRange(const void* addr, unsigned int size);

struct Struct_020d4894 {
    unsigned char unknown_0_[4];
    void* pStatus_4_;
};

// USA: GetMinWirelessSendBufferSize_020d4894
extern "C" ARM int GetMinWirelessSendBufferSize_020d4894(void) {
    struct Struct_020d4894* wirelessDriver = (struct Struct_020d4894*)GetWirelessDriver_020d41d8();
    if (CheckWirelessState_020d424c(2, 7, 8) != 0) return 0;
    InvalidateDataCacheRange((const void*)((int)((char*)wirelessDriver->pStatus_4_ + 0xc)), 4);
    if (*(int*)((char*)wirelessDriver->pStatus_4_ + 0xc) == 1) return 0;
    InvalidateDataCacheRange((const void*)((int)((char*)wirelessDriver->pStatus_4_ + 0x3c)), 4);
    return (*(unsigned short*)((char*)wirelessDriver->pStatus_4_ + 0x3c) + 0x1f) & ~0x1f;
}
