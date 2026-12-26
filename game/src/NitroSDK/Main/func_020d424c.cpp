#include <globaldefs.h>
#include "NitroSDK/Wireless.h"
#include "NitroSDK/Cache.h"


extern "C" int CheckWirelessDriverStarted_020d41e8();

struct Struct_020d424c
{
    unsigned short unknown_0_;
};

struct Struct_020d424c_2
{
    void* unknown_0_;
    Struct_020d424c* unknown_4_;
};

struct Struct_021142e0_3
{
    unsigned short unknown_0_;
    Struct_020d424c_2* pDriver_4_;
};

extern Struct_021142e0_3 gWirelessIPC_021142e0;

// USA: CheckWirelessState_020d424c
extern "C" ARM int CheckWirelessState_020d424c(int stateCount, ...)
{
    int result = CheckWirelessDriverStarted_020d41e8();
    unsigned short state;
    __builtin_va_list allowedStates;
    if (result != 0)
        return result;
    InvalidateDataCacheRange(&gWirelessIPC_021142e0.pDriver_4_->unknown_4_->unknown_0_, sizeof(unsigned short));
    state = gWirelessIPC_021142e0.pDriver_4_->unknown_4_->unknown_0_;
    __builtin_va_start(allowedStates, stateCount);
    result = 3;
    if (stateCount == 0)
        return result;
    do
    {
        if (__builtin_va_arg(allowedStates, unsigned long) == state)
            result = 0;
    } while (--stateCount != 0);
    __builtin_va_end(allowedStates);
    return result;
}
