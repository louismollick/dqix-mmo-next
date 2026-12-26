#include <globaldefs.h>
#include "NitroSDK/Memory.h"

extern "C" void* PopFreeWirelessCommandBuffer_020d4064(void);
void CleanCacheRange(const void* addr, unsigned int size);
extern "C" int EnqueueValue_020c7e0c(void* queue, void* value, int flags);

extern int data_021142e8;

// USA: SendWirelessRequest_020d4168
extern "C" ARM int SendWirelessRequest_020d4168(void* request, unsigned int requestSize) {
    void* commandBuffer = PopFreeWirelessCommandBuffer_020d4064();
    if (commandBuffer == NULL) {
        return 8;
    }
    VectorizedInvertedMemcpy(request, commandBuffer, requestSize);
    CleanCacheRange((const void*)((int)commandBuffer), requestSize);
    EnqueueValue_020c7e0c(&data_021142e8, commandBuffer, 1);
    return 2;
}
