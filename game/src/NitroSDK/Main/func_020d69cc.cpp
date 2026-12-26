#include <globaldefs.h>
#include "NitroSDK/Wireless.h"

#include "NitroSDK/Cache.h"


extern "C" void Memcpy16Bit_020ca3b8(int, void*, int);
extern "C" void SetWirelessCommandCallback_020d404c(int command, int callback);

extern char gWirelessHostInfoBuffer_02114d80;


// USA: SetWirelessHostInfo_020d69cc
extern "C" ARM int SetWirelessHostInfo_020d69cc(int callback, int hostInfo, int hostInfoSize, int gameId, unsigned short sessionId, unsigned char hostFlags) {
    int result = CheckWirelessState_020d424c(2, 7, 9);
    if (result != 0) {
        return result;
    }
    if (hostInfo == 0) {
        return 6;
    }
    if ((unsigned int)hostInfoSize > 0x70) {
        return 6;
    }
    Memcpy16Bit_020ca3b8(hostInfo, &gWirelessHostInfoBuffer_02114d80, hostInfoSize);
    CleanCacheRange(&gWirelessHostInfoBuffer_02114d80, hostInfoSize);
    SetWirelessCommandCallback_020d404c(0x18, callback);
    result = SendWirelessCommand_020d40bc(0x18, 5, &gWirelessHostInfoBuffer_02114d80, hostInfoSize, gameId, sessionId, hostFlags);
    if (result == 0) {
        result = 2;
    }
    return result;
}
