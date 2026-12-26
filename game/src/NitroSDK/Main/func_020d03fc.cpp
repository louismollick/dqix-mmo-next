#include <globaldefs.h>
#include "NitroSDK/Filesystem/CardReadManager.h"
#include "NitroSDK/Interrupts.h"

extern "C" int func_020d0fc4(CardReadManager*, int command, int retries);

void FinishSaveTask(CardReadManager* manager)
{
    const auto callback = manager->onComplete;
    NitroHandle* handle = manager->handle;
    const int irq = DisableIRQInterrupts();
    manager->flags &= ~((1 << READ_MANAGER_FLAG_HARDWARE_READ_IN_PROGRESS) |
                        (1 << READ_MANAGER_FLAG_CONTEXT_HAS_TASK_PENDING) | (1 << CARTRIDGE_READ_CONTEXT_FLAG_6));
    UnblockContexts(&manager->ongoingReadBlock);
    if (manager->flags & (1 << CARTRIDGE_READ_CONTEXT_FLAG_4))
        MarkContextReadyAndSwitch(&manager->cartridgeReadContext);
    SetIRQInterruptState(irq);
    if (callback) callback(handle);
}

// USA: func_020d03fc
extern "C" ARM void func_020d03fc(CardReadManager* manager)
{
    if (manager->flags & (1 << CARTRIDGE_READ_CONTEXT_FLAG_6))
    {
        manager->flags &= ~(1 << CARTRIDGE_READ_CONTEXT_FLAG_6);
        manager->pSharedData->unknown_0 = 7; // cancelled
    }
    else
    {
        // No ARM7 cache or staging buffer separates the game from the chip.
        auto& request = manager->pSharedData->unknown_4_;
        request.unknown_8_ = manager->cartridgeReadOffset;
        request.unknown_c_ = (unsigned int)manager->writeDst;
        request.unknown_10_ = manager->writeLength;
        const int command = manager->unknown_2c[0], retries = manager->unknown_2c[1];
        const bool verify = manager->unknown_2c[2] == 2;
        if (func_020d0fc4(manager, command, retries) && (!verify || func_020d0fc4(manager, 9, 1)))
        {
            manager->cartridgeReadOffset += manager->writeLength;
            manager->writeDst = (unsigned char*)((unsigned int)manager->writeDst + manager->writeLength);
            manager->writeLength = 0;
        }
    }
    FinishSaveTask(manager);
}
