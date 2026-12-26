#include <globaldefs.h>
#include "NitroSDK/Filesystem/FSInnerDefs.h"
#include "NitroSDK/Interrupts.h"

extern "C" void func_020c9be0();
extern "C" int func_020d0fc4(CardReadManager*, int command, int retries);
void FinishSaveTask(CardReadManager* manager);

// USA: func_020d06fc
extern "C" ARM int func_020d06fc(void* device)
{
    if (!device) func_020c9be0();
    VerifyCardReadManagerInitialized();

    CardReadManager* manager = &data_021118e0;
    const int irq = DisableIRQInterrupts();
    while (manager->flags & (1 << READ_MANAGER_FLAG_HARDWARE_READ_IN_PROGRESS))
        BlockCurrentContext(&manager->ongoingReadBlock);
    manager->flags |= 1 << READ_MANAGER_FLAG_HARDWARE_READ_IN_PROGRESS;
    manager->onComplete = NULL;
    manager->handle = NULL;
    SetIRQInterruptState(irq);

    func_020d0078((unsigned int)device);
    manager->currentTaskExecutionContext = gContextScheduler_02111304.activeContext;

    // Probe the first byte of the configured chip.
    auto& request = manager->pSharedData->unknown_4_;
    request.unknown_8_ = 0;
    request.unknown_c_ = (unsigned int)manager->unknown;
    request.unknown_10_ = 1;
    func_020d0fc4(manager, 6, 1);
    FinishSaveTask(manager);
    return manager->pSharedData->unknown_0 == 0;
}
