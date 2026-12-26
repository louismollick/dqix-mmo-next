#include "NitroSDK/DMA.h"
#include "NitroSDK/Interrupts.h"

extern "C" void func_020c9be0();
extern "C" void func_020ca3ec(unsigned int value, void* dst, unsigned int size);
extern "C" void func_020ca408(const void* src, void* dst, unsigned int size);
extern "C" void Memcpy16Bit_020ca3b8(const void* src, void* dst, unsigned int size);

static const unsigned int COUNT_MASK = 0x1fffff;

static void checkSource(int channel, unsigned int address)
{
    // Channel zero cannot read I/O registers or the cartridge.
    if (channel == 0 && (address >> 24 == 4 || address >= 0x08000000))
        func_020c9be0();
}

void DMAMemsetSynchronous(int channel, unsigned int dst, unsigned int value, unsigned int len)
{
    if (!len) return;
    int prior = DisableIRQInterrupts();
    unsigned int count = (len >> 2) & COUNT_MASK;
    if (dst >> 24 != 4) func_020ca3ec(value, (void*)dst, count * 4);
    SetIRQInterruptState(prior);
}

unsigned int WordDMABytes(int channel, unsigned int src, unsigned int len)
{
    checkSource(channel, src);
    checkSource(channel, src + len);
    if (!len) return 0;
    unsigned int count = (len >> 2) & COUNT_MASK;
    return count * 4;
}

void DMAMemcpySynchronous(int channel, unsigned int src, unsigned int dst, unsigned int len)
{
    unsigned int bytes = WordDMABytes(channel, src, len);
    if (bytes && dst >> 24 != 4) func_020ca408((const void*)src, (void*)dst, bytes);
}

void DMAMemcpySynchronous16Bit(int channel, unsigned int src, unsigned int dst, unsigned int len)
{
    if (!len) return;
    checkSource(channel, src);
    checkSource(channel, src + len);
    unsigned int count = (len >> 1) & COUNT_MASK;
    if (dst >> 24 != 4) Memcpy16Bit_020ca3b8((const void*)src, (void*)dst, count * 2);
}

// Restoring interrupts here can deliver a pending ARM7 reply, even for
// channels other than zero. Keep that boundary around graphics uploads.
void AwaitDMACompletion(int)
{
    int prior = DisableIRQInterrupts();
    SetIRQInterruptState(prior);
}

void ResetAllDMAChannels()
{
    for (int channel = 0; channel < 4; channel++) AwaitDMACompletion(channel);
}
