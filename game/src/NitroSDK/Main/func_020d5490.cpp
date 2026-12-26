#include <globaldefs.h>
#include "NitroSDK/Wireless.h"

extern "C" void SetWirelessCommandCallback_020d404c(int command, int callback);

// USA: StopWirelessSearch_020d5490
extern "C" ARM int StopWirelessSearch_020d5490(int callback) {
    int result = CheckWirelessState_020d424c(1, 5);
    if (result != 0) return result;
    SetWirelessCommandCallback_020d404c(0xb, callback);
    result = SendWirelessCommand_020d40bc(0xb, 0);
    if (result == 0) result = 2;
    return result;
}
