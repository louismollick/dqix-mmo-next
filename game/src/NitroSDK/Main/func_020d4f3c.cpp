#include <globaldefs.h>
#include "NitroSDK/Wireless.h"

extern "C" void SetWirelessCommandCallback_020d404c(int command, int callback);

// USA: func_020d4f3c
extern "C" ARM int func_020d4f3c(int arg0) {
    int var0 = CheckWirelessState_020d424c(1, 2);
    if (var0 != 0) return var0;
    SetWirelessCommandCallback_020d404c(6, arg0);
    var0 = SendWirelessCommand_020d40bc(6, 0);
    if (var0 == 0) var0 = 2;
    return var0;
}
