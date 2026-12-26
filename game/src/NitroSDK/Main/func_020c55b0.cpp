#include <globaldefs.h>
#include "NitroSDK/DMA.h"



extern "C" void func_020ca3ec(int arg0, void* arg1, int arg2);

// USA: Clear3DEngineTables_020c55b0
extern "C" ARM void Clear3DEngineTables_020c55b0() {
    if (data_020f2270 != -1) {
        AwaitDMACompletion(data_020f2270);
        DMAMemsetSynchronous(data_020f2270, 0x4000330, 0, 0x10);
        DMAMemsetSynchronous(data_020f2270, 0x4000360, 0, 0x60);
    } else {
        func_020ca3ec(0, (void*)0x4000330, 0x10);
        func_020ca3ec(0, (void*)0x4000360, 0x60);
    }
    int i = 0;
    do {
        i++;
        *(volatile unsigned int*)0x40004d0 = 0;
    } while (i < 0x20);
}
