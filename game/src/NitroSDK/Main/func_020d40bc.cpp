#include <globaldefs.h>
#include "NitroSDK/Wireless.h"
#include "NitroSDK/Cache.h"

#include "NitroSDK/IPC.h"

extern "C" void* PopFreeWirelessCommandBuffer_020d4064();
extern "C" int EnqueueValue_020c7e0c(void* queue, void* value, int flags);

extern int data_021142e8;

// USA: SendWirelessCommand_020d40bc
extern "C" ARM int SendWirelessCommand_020d40bc(int command, unsigned short paramCount, ...)
{
    __builtin_va_list params;
    int i;
    int sendResult;
    unsigned long* commandBuffer;
    commandBuffer = (unsigned long*)PopFreeWirelessCommandBuffer_020d4064();
    if (commandBuffer == NULL)
        return 8;
    *(unsigned short*)commandBuffer = command;
    __builtin_va_start(params, paramCount);
    for (i = 0; i < paramCount; i++)
        commandBuffer[i + 1] = __builtin_va_arg(params, unsigned long);
    __builtin_va_end(params);
    CleanCacheRange(commandBuffer, 0x100);
    sendResult = SendCommandToArm7(10, (int)commandBuffer, false);
    EnqueueValue_020c7e0c(&data_021142e8, commandBuffer, 1);
    if (sendResult < 0)
        return 8;
    return 2;
}
