// Reading the cartridge: a copy, done at once.
#include "NitroSDK/Filesystem/FSInnerDefs.h"
#include "NitroSDK/Interrupts.h"
#include "host.h"

void LoadDataFromCartridgeToMemory(unsigned int dmaChannel,
    unsigned int cartridgeOffset, void* dest, unsigned int length,
    CardReadManager::CompletionCallback onComplete, NitroHandle* handle, CBool async)
{
    host_read_rom(cartridgeOffset, dest, length);
    data_02111880.unknown_0 = 0;
    if (onComplete != NULL)
        onComplete(handle);
}

void InitializeCardReading()
{
    CardReadManager* readManager = &data_021118e0;
    if (readManager->flags != 0)
        return;

    readManager->flags = (1 << CARTRIDGE_READ_CONTEXT_FLAG_0);
    InitializeCardReadManager();
}

void CartridgeReadContextLoop()
{
    CardReadManager* readManager = &data_021118e0;
    while (true)
    {
        int priorState = DisableIRQInterrupts();
        if (!(readManager->flags & (1 << READ_MANAGER_FLAG_CONTEXT_HAS_TASK_PENDING)))
        {
            do {
                BlockCurrentContext(NULL);
            } while (!(readManager->flags & (1 << READ_MANAGER_FLAG_CONTEXT_HAS_TASK_PENDING)));
        }
        SetIRQInterruptState(priorState);
        readManager->cartridgeReadProc(readManager);
    }
}
